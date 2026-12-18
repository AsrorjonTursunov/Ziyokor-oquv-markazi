import { periodBounds } from '../utils/clock.js'

// Balance per student: active charges minus completed payments (TZ §12).
// Positive balance = debt. Partial payments simply reduce the balance.
const BALANCES_CTE = `
  WITH charged AS (
    SELECT student_id, SUM(amount) AS total FROM charges WHERE status = 'active' GROUP BY student_id
  ),
  paid AS (
    SELECT student_id, SUM(amount) AS total FROM payments WHERE status = 'completed' GROUP BY student_id
  ),
  balances AS (
    SELECT c.student_id, c.total - COALESCE(p.total, 0) AS balance
    FROM charged c LEFT JOIN paid p ON p.student_id = c.student_id
  )`

export function createDashboardService({ db, clock, billing, reports }) {
  const statements = {
    students: db.prepare("SELECT COUNT(*) AS total, COALESCE(SUM(status = 'active'), 0) AS active FROM students"),
    teachers: db.prepare("SELECT COUNT(*) FROM teachers WHERE status = 'active'").pluck(),
    groups: db.prepare("SELECT COUNT(*) FROM groups WHERE status = 'active'").pluck(),
    revenue: db
      .prepare("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = 'completed' AND paid_date BETWEEN ? AND ?")
      .pluck(),
    debt: db.prepare(`${BALANCES_CTE}
      SELECT COALESCE(SUM(balance), 0) AS total, COUNT(*) AS debtors FROM balances WHERE balance > 0`),
    newApplications: db.prepare("SELECT COUNT(*) FROM applications WHERE status = 'new'").pluck(),
    todayLessons: db.prepare(`
      SELECT g.id, g.name, g.start_time, g.end_time, g.room,
             c.name AS course_name, t.full_name AS teacher_name,
             (SELECT COUNT(*) FROM group_students gs WHERE gs.group_id = g.id AND gs.left_date IS NULL) AS student_count
      FROM groups g
      JOIN courses c ON c.id = g.course_id
      LEFT JOIN teachers t ON t.id = g.teacher_id
      WHERE g.status = 'active' AND instr(',' || g.lesson_days || ',', ',' || ? || ',') > 0
      ORDER BY g.start_time, g.name`),
    recentPayments: db.prepare(`
      SELECT p.id, p.amount, p.paid_date, p.method, s.id AS student_id, s.full_name AS student_name
      FROM payments p JOIN students s ON s.id = p.student_id
      WHERE p.status = 'completed'
      ORDER BY p.paid_date DESC, p.id DESC LIMIT 5`),
    recentApplications: db.prepare(`
      SELECT id, name, phone, course_name, status, created_at FROM applications
      WHERE status IN ('new', 'review')
      ORDER BY created_at DESC, id DESC LIMIT 5`),
    topDebtors: db.prepare(`${BALANCES_CTE}
      SELECT s.id, s.full_name, s.phone, b.balance
      FROM balances b JOIN students s ON s.id = b.student_id
      WHERE b.balance > 0
      ORDER BY b.balance DESC LIMIT 5`),
    notifications: db.prepare(`
      SELECT id, type, priority, title, message, link, created_at FROM notifications
      WHERE is_read = 0
      ORDER BY priority = 'high' DESC, created_at DESC, id DESC LIMIT 5`),
  }

  /** Everything the dashboard shows, computed from live data in one read transaction. */
  const compute = db.transaction(() => {
    const today = clock.today()
    const period = clock.currentPeriod()
    const { from, to } = periodBounds(period)
    const students = statements.students.get()
    const debt = statements.debt.get()

    return {
      date: today,
      period,
      stats: {
        totalStudents: students.total,
        activeStudents: students.active,
        teachers: statements.teachers.get(),
        groups: statements.groups.get(),
        monthlyRevenue: statements.revenue.get(from, to),
        totalDebt: debt.total,
        debtors: debt.debtors,
        newApplications: statements.newApplications.get(),
      },
      // Bound as text: better-sqlite3 binds JS numbers as REAL, which would become '1.0'.
      todayLessons: statements.todayLessons.all(String(clock.isoWeekday())).map((g) => ({
        id: g.id,
        name: g.name,
        startTime: g.start_time,
        endTime: g.end_time,
        room: g.room,
        courseName: g.course_name,
        teacherName: g.teacher_name,
        studentCount: g.student_count,
      })),
      recentPayments: statements.recentPayments.all().map((p) => ({
        id: p.id,
        amount: p.amount,
        paidDate: p.paid_date,
        method: p.method,
        studentId: p.student_id,
        studentName: p.student_name,
      })),
      recentApplications: statements.recentApplications.all().map((a) => ({
        id: a.id,
        name: a.name,
        phone: a.phone,
        courseName: a.course_name,
        status: a.status,
        createdAt: a.created_at,
      })),
      debtors: statements.topDebtors.all().map((d) => ({
        id: d.id,
        fullName: d.full_name,
        phone: d.phone,
        debt: d.balance,
      })),
      notifications: statements.notifications.all().map((n) => ({
        id: n.id,
        type: n.type,
        priority: n.priority,
        title: n.title,
        message: n.message,
        link: n.link,
        createdAt: n.created_at,
      })),
    }
  })

  return {
    summary() {
      // This month's charges must exist before debt is computed.
      billing.ensureSynced()
      return { ...compute(), charts: reports.charts() }
    },
  }
}
