// Reports (TZ §15) and the dashboard charts (TZ §6), computed from live data.
// Every series is filled with zero rows for days/months without data, so a
// chart never skips a month and a table always shows the whole range.
import { daysBetween, monthsBetween, periodBounds, shiftPeriod } from '../utils/clock.js'
import { monthlyAmountSql } from './sqlFragments.js'

const BALANCES = `
  WITH charged AS (SELECT student_id, SUM(amount) AS total FROM charges WHERE status = 'active' GROUP BY student_id),
  paid AS (SELECT student_id, SUM(amount) AS total, MAX(paid_date) AS last_paid FROM payments WHERE status = 'completed' GROUP BY student_id),
  balances AS (
    SELECT c.student_id, c.total - COALESCE(p.total, 0) AS balance, COALESCE(p.total, 0) AS paid, p.last_paid
    FROM charged c LEFT JOIN paid p ON p.student_id = c.student_id
  )`

/** Share of lessons attended (present or late), or null when nothing was marked. */
const rate = (marks, attended) => (marks > 0 ? Math.round((attended / marks) * 1000) / 1000 : null)

const KEY = { day: 'paid_date', month: 'substr(paid_date, 1, 7)', year: 'substr(paid_date, 1, 4)' }

export function createReportService({ db, clock, billing }) {
  const revenueBy = Object.fromEntries(
    Object.entries(KEY).map(([g, key]) => [
      g,
      db.prepare(`SELECT ${key} AS key, SUM(amount) AS total, COUNT(*) AS count FROM payments
        WHERE status = 'completed' AND paid_date BETWEEN @from AND @to GROUP BY key`),
    ]),
  )
  const billedBy = {
    month: db.prepare(`SELECT period AS key, SUM(amount) AS total FROM charges
      WHERE status = 'active' AND period BETWEEN @fromPeriod AND @toPeriod GROUP BY key`),
    year: db.prepare(`SELECT substr(period, 1, 4) AS key, SUM(amount) AS total FROM charges
      WHERE status = 'active' AND period BETWEEN @fromPeriod AND @toPeriod GROUP BY key`),
  }

  const statements = {
    firstPayment: db.prepare("SELECT MIN(paid_date) FROM payments WHERE status = 'completed'").pluck(),
    byMethod: db.prepare(`SELECT method, SUM(amount) AS total, COUNT(*) AS count FROM payments
      WHERE status = 'completed' AND paid_date BETWEEN @from AND @to GROUP BY method ORDER BY total DESC`),
    billed: db.prepare(`SELECT COALESCE(SUM(amount), 0) AS total, COALESCE(SUM(discount_amount), 0) AS discounts FROM charges
      WHERE status = 'active' AND period BETWEEN @fromPeriod AND @toPeriod`),

    studentTotals: db.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(status = 'active'), 0) AS active,
        COALESCE(SUM(enrolled_date BETWEEN @from AND @to), 0) AS new_in_range,
        COALESCE(SUM(status = 'active' AND NOT EXISTS (
          SELECT 1 FROM group_students gs WHERE gs.student_id = students.id AND gs.left_date IS NULL)), 0) AS without_group
      FROM students`),
    studyingNow: db.prepare('SELECT COUNT(DISTINCT student_id) FROM group_students WHERE left_date IS NULL').pluck(),
    studying: db.prepare(`SELECT COUNT(DISTINCT student_id) FROM group_students
      WHERE joined_date <= @to AND (left_date IS NULL OR left_date >= @from)`).pluck(),
    joined: db.prepare('SELECT COUNT(*) FROM students WHERE enrolled_date BETWEEN @from AND @to').pluck(),
    // A student "left" in the month their last enrollment ended, if none is open.
    left: db.prepare(`SELECT COUNT(*) FROM (
        SELECT MAX(COALESCE(left_date, '9999-12-31')) AS last FROM group_students GROUP BY student_id
      ) WHERE last BETWEEN @from AND @to`).pluck(),
    byCourse: db.prepare(`SELECT c.id, c.name, COUNT(DISTINCT gs.student_id) AS students
      FROM courses c JOIN groups g ON g.course_id = c.id
      JOIN group_students gs ON gs.group_id = g.id AND gs.left_date IS NULL
      GROUP BY c.id ORDER BY students DESC, c.name COLLATE NOCASE`),

    attendanceByMonth: db.prepare(`SELECT substr(lesson_date, 1, 7) AS key,
        SUM(status = 'present') AS present, SUM(status = 'late') AS late, SUM(status = 'absent') AS absent
      FROM attendance WHERE lesson_date BETWEEN @from AND @to AND (@groupId IS NULL OR group_id = @groupId) GROUP BY key`),
    attendanceLessons: db.prepare(`SELECT COUNT(DISTINCT group_id || '|' || lesson_date) FROM attendance
      WHERE lesson_date BETWEEN @from AND @to AND (@groupId IS NULL OR group_id = @groupId)`).pluck(),
    attendanceGroups: db.prepare(`SELECT g.id, g.name, c.name AS course_name, t.full_name AS teacher_name,
        COUNT(DISTINCT a.lesson_date) AS lessons, COUNT(*) AS marks,
        SUM(a.status = 'present') AS present, SUM(a.status = 'late') AS late, SUM(a.status = 'absent') AS absent
      FROM attendance a JOIN groups g ON g.id = a.group_id JOIN courses c ON c.id = g.course_id
      LEFT JOIN teachers t ON t.id = g.teacher_id
      WHERE a.lesson_date BETWEEN @from AND @to AND (@groupId IS NULL OR a.group_id = @groupId)
      GROUP BY g.id ORDER BY g.name COLLATE NOCASE`),
    // Students who missed more than 30% of at least three marked lessons.
    attendanceLow: db.prepare(`SELECT s.id, s.full_name, s.phone, COUNT(*) AS marks,
        SUM(a.status = 'absent') AS absent, SUM(a.status = 'late') AS late
      FROM attendance a JOIN students s ON s.id = a.student_id
      WHERE a.lesson_date BETWEEN @from AND @to AND (@groupId IS NULL OR a.group_id = @groupId)
      GROUP BY s.id HAVING COUNT(*) >= 3 AND (COUNT(*) - SUM(a.status = 'absent')) * 10 < COUNT(*) * 7
      ORDER BY (COUNT(*) - SUM(a.status = 'absent')) * 1.0 / COUNT(*), s.full_name COLLATE NOCASE LIMIT 50`),
    group: db.prepare('SELECT id, name FROM groups WHERE id = ?'),

    debtors: db.prepare(`${BALANCES}
      SELECT s.id, s.full_name, s.phone, s.status, b.balance, b.paid, b.last_paid,
        (SELECT COALESCE(SUM(${monthlyAmountSql}), 0) FROM group_students gs WHERE gs.student_id = s.id AND gs.left_date IS NULL) AS monthly,
        (SELECT group_concat(g.name, ', ') FROM group_students gs JOIN groups g ON g.id = gs.group_id
          WHERE gs.student_id = s.id AND gs.left_date IS NULL) AS groups
      FROM balances b JOIN students s ON s.id = b.student_id
      WHERE b.balance > 0 ORDER BY b.balance DESC, s.full_name COLLATE NOCASE`),
    chargesOf: db.prepare(`SELECT student_id, period, amount FROM charges
      WHERE status = 'active' AND student_id IN (SELECT value FROM json_each(?)) ORDER BY student_id, period, id`),

    courses: db.prepare(`SELECT c.id, c.name, c.status, c.monthly_price,
        (SELECT COUNT(*) FROM groups g WHERE g.course_id = c.id AND g.status = 'active') AS groups,
        (SELECT COUNT(DISTINCT gs.student_id) FROM group_students gs JOIN groups g ON g.id = gs.group_id
          WHERE g.course_id = c.id AND gs.left_date IS NULL) AS students,
        (SELECT COUNT(*) FROM group_students gs JOIN groups g ON g.id = gs.group_id
          WHERE g.course_id = c.id AND gs.joined_date BETWEEN @from AND @to) AS joined,
        (SELECT COUNT(*) FROM group_students gs JOIN groups g ON g.id = gs.group_id
          WHERE g.course_id = c.id AND gs.left_date BETWEEN @from AND @to) AS left_count,
        (SELECT COALESCE(SUM(ch.amount), 0) FROM charges ch
          WHERE ch.course_id = c.id AND ch.status = 'active' AND ch.period BETWEEN @fromPeriod AND @toPeriod) AS billed,
        (SELECT COALESCE(SUM(ch.discount_amount), 0) FROM charges ch
          WHERE ch.course_id = c.id AND ch.status = 'active' AND ch.period BETWEEN @fromPeriod AND @toPeriod) AS discounts
      FROM courses c ORDER BY c.status = 'active' DESC, students DESC, c.name COLLATE NOCASE`),

    // Teacher activity uses each group's current teacher.
    teachers: db.prepare(`SELECT t.id, t.full_name, t.status, t.specialization,
        (SELECT COUNT(*) FROM groups g WHERE g.teacher_id = t.id AND g.status = 'active') AS groups,
        (SELECT COUNT(DISTINCT gs.student_id) FROM group_students gs JOIN groups g ON g.id = gs.group_id
          WHERE g.teacher_id = t.id AND g.status = 'active' AND gs.left_date IS NULL) AS students,
        COALESCE(att.lessons, 0) AS lessons, COALESCE(att.marks, 0) AS marks, COALESCE(att.attended, 0) AS attended,
        (SELECT COALESCE(SUM(ch.amount), 0) FROM charges ch JOIN groups g ON g.id = ch.group_id
          WHERE g.teacher_id = t.id AND ch.status = 'active' AND ch.period BETWEEN @fromPeriod AND @toPeriod) AS billed
      FROM teachers t LEFT JOIN (
        SELECT g.teacher_id, COUNT(DISTINCT a.group_id || '|' || a.lesson_date) AS lessons,
          COUNT(*) AS marks, SUM(a.status <> 'absent') AS attended
        FROM attendance a JOIN groups g ON g.id = a.group_id
        WHERE a.lesson_date BETWEEN @from AND @to GROUP BY g.teacher_id
      ) att ON att.teacher_id = t.id
      ORDER BY t.status = 'active' DESC, t.full_name COLLATE NOCASE`),
  }

  const today = () => clock.today()
  const thisMonth = () => periodBounds(clock.currentPeriod())
  /** The last `count` months up to and including this one. */
  const lastMonths = (count) => {
    const period = clock.currentPeriod()
    return { from: periodBounds(shiftPeriod(period, -(count - 1))).from, to: periodBounds(period).to }
  }
  const withPeriods = (r) => ({ ...r, fromPeriod: r.from.slice(0, 7), toPeriod: r.to.slice(0, 7) })
  const resolve = (query, fallback) => {
    const d = fallback()
    return withPeriods({ from: query.from ?? d.from, to: query.to ?? d.to })
  }

  function revenue(query = {}) {
    const granularity = query.granularity ?? 'month'
    const fallback = {
      day: thisMonth,
      month: () => lastMonths(12),
      year: () => ({ from: `${(statements.firstPayment.get() ?? today()).slice(0, 4)}-01-01`, to: `${today().slice(0, 4)}-12-31` }),
    }[granularity]
    const r = resolve(query, fallback)
    const totals = new Map(revenueBy[granularity].all(r).map((x) => [x.key, x]))
    const billed = billedBy[granularity] ? new Map(billedBy[granularity].all(r).map((x) => [x.key, x.total])) : null
    const keys = {
      day: () => daysBetween(r.from, r.to),
      month: () => monthsBetween(r.from, r.to),
      year: () => Array.from({ length: Number(r.to.slice(0, 4)) - Number(r.from.slice(0, 4)) + 1 }, (_, i) => String(Number(r.from.slice(0, 4)) + i)),
    }[granularity]()
    const series = keys.map((key) => ({
      period: key,
      total: totals.get(key)?.total ?? 0,
      count: totals.get(key)?.count ?? 0,
      ...(billed ? { billed: billed.get(key) ?? 0 } : {}),
    }))
    const total = series.reduce((s, x) => s + x.total, 0)
    const count = series.reduce((s, x) => s + x.count, 0)
    const billedTotal = statements.billed.get(r)
    return {
      granularity,
      from: r.from,
      to: r.to,
      summary: {
        total,
        count,
        average: count ? Math.round(total / count) : 0,
        billed: billedTotal.total,
        discounts: billedTotal.discounts,
      },
      series,
      byMethod: statements.byMethod.all(r),
    }
  }

  function students(query = {}) {
    const r = resolve(query, () => lastMonths(12))
    const totals = statements.studentTotals.get(r)
    const series = monthsBetween(r.from, r.to).map((period) => {
      const b = periodBounds(period)
      return { period, studying: statements.studying.get(b), joined: statements.joined.get(b), left: statements.left.get(b) }
    })
    return {
      from: r.from,
      to: r.to,
      summary: {
        total: totals.total,
        active: totals.active,
        inactive: totals.total - totals.active,
        studyingNow: statements.studyingNow.get(),
        withoutGroup: totals.without_group,
        newInRange: totals.new_in_range,
      },
      series,
      byCourse: statements.byCourse.all(),
    }
  }

  function attendance(query = {}) {
    const r = { ...resolve(query, thisMonth), groupId: query.groupId ?? null }
    const byMonth = new Map(statements.attendanceByMonth.all(r).map((x) => [x.key, x]))
    const series = monthsBetween(r.from, r.to).map((period) => {
      const m = byMonth.get(period) ?? { present: 0, late: 0, absent: 0 }
      const marks = m.present + m.late + m.absent
      return { period, present: m.present, late: m.late, absent: m.absent, marks, rate: rate(marks, m.present + m.late) }
    })
    const sum = (k) => series.reduce((s, x) => s + x[k], 0)
    const marks = sum('marks')
    return {
      from: r.from,
      to: r.to,
      group: r.groupId ? statements.group.get(r.groupId) ?? null : null,
      summary: {
        lessons: statements.attendanceLessons.get(r),
        marks,
        present: sum('present'),
        late: sum('late'),
        absent: sum('absent'),
        rate: rate(marks, sum('present') + sum('late')),
      },
      series,
      groups: statements.attendanceGroups.all(r).map((g) => ({
        id: g.id,
        name: g.name,
        courseName: g.course_name,
        teacherName: g.teacher_name,
        lessons: g.lessons,
        marks: g.marks,
        present: g.present,
        late: g.late,
        absent: g.absent,
        rate: rate(g.marks, g.present + g.late),
      })),
      lowAttendance: statements.attendanceLow.all(r).map((s) => ({
        id: s.id,
        fullName: s.full_name,
        phone: s.phone,
        marks: s.marks,
        absent: s.absent,
        late: s.late,
        rate: rate(s.marks, s.marks - s.absent),
      })),
    }
  }

  function debt() {
    billing.ensureSynced()
    const rows = statements.debtors.all()
    // Oldest unpaid month: payments cover charges oldest first.
    const charges = statements.chargesOf.all(JSON.stringify(rows.map((r) => r.id)))
    const oldest = new Map()
    const covered = new Map(rows.map((r) => [r.id, r.paid]))
    for (const c of charges) {
      if (oldest.has(c.student_id)) continue
      const left = covered.get(c.student_id) - c.amount
      if (left < 0) oldest.set(c.student_id, c.period)
      else covered.set(c.student_id, left)
    }
    const items = rows.map((d) => ({
      id: d.id,
      fullName: d.full_name,
      phone: d.phone,
      status: d.status,
      groups: d.groups ?? '',
      monthly: d.monthly,
      balance: d.balance,
      monthsOwed: d.monthly > 0 ? Math.round((d.balance / d.monthly) * 10) / 10 : null,
      oldestUnpaid: oldest.get(d.id) ?? null,
      lastPaidDate: d.last_paid,
    }))
    const total = items.reduce((s, d) => s + d.balance, 0)
    return {
      date: today(),
      summary: { total, debtors: items.length, average: items.length ? Math.round(total / items.length) : 0 },
      items,
    }
  }

  function courses(query = {}) {
    const r = resolve(query, thisMonth)
    const items = statements.courses.all(r).map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      monthlyPrice: c.monthly_price,
      groups: c.groups,
      students: c.students,
      joined: c.joined,
      left: c.left_count,
      billed: c.billed,
      discounts: c.discounts,
    }))
    const sum = (k) => items.reduce((s, x) => s + x[k], 0)
    return {
      from: r.from,
      to: r.to,
      summary: { courses: items.filter((c) => c.status === 'active').length, students: sum('students'), billed: sum('billed'), discounts: sum('discounts') },
      items,
    }
  }

  function teachers(query = {}) {
    const r = resolve(query, thisMonth)
    const items = statements.teachers.all(r).map((t) => ({
      id: t.id,
      fullName: t.full_name,
      status: t.status,
      specialization: t.specialization,
      groups: t.groups,
      students: t.students,
      lessons: t.lessons,
      marks: t.marks,
      rate: rate(t.marks, t.attended),
      billed: t.billed,
    }))
    const sum = (k) => items.reduce((s, x) => s + x[k], 0)
    return {
      from: r.from,
      to: r.to,
      summary: { teachers: items.filter((t) => t.status === 'active').length, lessons: sum('lessons'), students: sum('students') },
      items,
    }
  }

  const reports = { revenue, students, attendance, debt, courses, teachers }

  return {
    ...reports,
    /** Local date and time for "Tuzilgan: …" on exported files. */
    generatedAt: () => clock.dateTime(),
    /** One report by name, with an already validated query. */
    get: (name, query) => reports[name](query),
    /** Series for the dashboard charts (TZ §6). */
    charts() {
      const year = lastMonths(12)
      return {
        revenue: revenue({ granularity: 'month', ...year }).series,
        students: students(year).series,
        attendance: attendance(lastMonths(6)).series,
        courses: statements.byCourse.all(),
      }
    },
  }
}
