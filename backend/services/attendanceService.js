import { AppError, notFound } from '../utils/AppError.js'
import { periodBounds } from '../utils/clock.js'
import { lessonDays } from './sqlFragments.js'

const badRequest = (field, message) => new AppError(400, message, { code: 'VALIDATION_ERROR', fields: { [field]: message } })

/**
 * Attendance (TZ §11): one mark per student, group and day (enforced by a UNIQUE
 * constraint); saving the same day again updates the marks instead of adding rows.
 */
export function createAttendanceService({ db, clock }) {
  const statements = {
    group: db.prepare(`SELECT g.id, g.name, g.status, g.lesson_days, g.start_time, g.end_time, g.room,
        c.name AS course_name, t.full_name AS teacher_name
      FROM groups g JOIN courses c ON c.id = g.course_id LEFT JOIN teachers t ON t.id = g.teacher_id
      WHERE g.id = ?`),
    // Students who were members of the group on that day, with their mark if any.
    sheet: db.prepare(`
      SELECT s.id, s.full_name, s.phone, a.status, a.note
      FROM students s
      LEFT JOIN attendance a ON a.student_id = s.id AND a.group_id = @groupId AND a.lesson_date = @date
      WHERE EXISTS (SELECT 1 FROM group_students gs
              WHERE gs.student_id = s.id AND gs.group_id = @groupId
                AND gs.joined_date <= @date AND (gs.left_date IS NULL OR gs.left_date >= @date))
         OR a.id IS NOT NULL
      ORDER BY s.full_name COLLATE NOCASE`),
    upsert: db.prepare(`INSERT INTO attendance (group_id, student_id, lesson_date, status, note)
      VALUES (@groupId, @studentId, @date, @status, @note)
      ON CONFLICT (group_id, student_id, lesson_date)
      DO UPDATE SET status = excluded.status, note = excluded.note, updated_at = CURRENT_TIMESTAMP`),
    removeDay: db.prepare('DELETE FROM attendance WHERE group_id = ? AND lesson_date = ?'),
    history: db.prepare(`SELECT lesson_date,
        SUM(status = 'present') AS present, SUM(status = 'late') AS late, SUM(status = 'absent') AS absent, COUNT(*) AS total
      FROM attendance
      WHERE group_id = @groupId AND (@from IS NULL OR lesson_date >= @from) AND (@to IS NULL OR lesson_date <= @to)
      GROUP BY lesson_date ORDER BY lesson_date DESC LIMIT 120`),
    reportDates: db.prepare(`SELECT DISTINCT lesson_date FROM attendance
      WHERE group_id = @groupId AND lesson_date BETWEEN @from AND @to ORDER BY lesson_date`).pluck(),
    reportStudents: db.prepare(`
      SELECT s.id, s.full_name FROM students s
      WHERE EXISTS (SELECT 1 FROM group_students gs WHERE gs.student_id = s.id AND gs.group_id = @groupId
                     AND gs.joined_date <= @to AND (gs.left_date IS NULL OR gs.left_date >= @from))
         OR EXISTS (SELECT 1 FROM attendance a WHERE a.student_id = s.id AND a.group_id = @groupId
                     AND a.lesson_date BETWEEN @from AND @to)
      ORDER BY s.full_name COLLATE NOCASE`),
    reportMarks: db.prepare(`SELECT student_id, lesson_date, status FROM attendance
      WHERE group_id = @groupId AND lesson_date BETWEEN @from AND @to`),
  }

  function requireGroup(groupId) {
    const group = statements.group.get(groupId)
    if (!group) throw notFound('Guruh topilmadi.')
    return {
      id: group.id,
      name: group.name,
      status: group.status,
      courseName: group.course_name,
      teacherName: group.teacher_name,
      lessonDays: lessonDays(group.lesson_days),
      startTime: group.start_time,
      endTime: group.end_time,
      room: group.room,
    }
  }

  const isoWeekday = (date) => {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay()
    return day === 0 ? 7 : day
  }

  function sheet(groupId, date) {
    const group = requireGroup(groupId)
    const students = statements.sheet.all({ groupId, date }).map((s) => ({
      id: s.id,
      fullName: s.full_name,
      phone: s.phone,
      status: s.status,
      note: s.note ?? '',
    }))
    return {
      group,
      date,
      isLessonDay: group.lessonDays.includes(isoWeekday(date)),
      saved: students.some((s) => s.status),
      students,
    }
  }

  const rate = (row) => (row.total ? Math.round(((row.present + row.late) / row.total) * 100) : null)

  return {
    sheet,

    save: db.transaction(({ groupId, date, records }) => {
      if (date > clock.today()) throw badRequest('date', 'Kelajakdagi sana uchun davomat yozib bo‘lmaydi.')
      const current = sheet(groupId, date)
      const allowed = new Set(current.students.map((s) => s.id))
      const seen = new Set()
      for (const record of records) {
        if (!allowed.has(record.studentId)) {
          throw badRequest('records', 'Ro‘yxatda shu kuni guruhda bo‘lmagan o‘quvchi bor. Sahifani yangilang.')
        }
        if (seen.has(record.studentId)) throw badRequest('records', 'Bir o‘quvchi ikki marta belgilangan.')
        seen.add(record.studentId)
      }
      for (const record of records) statements.upsert.run({ groupId, date, ...record })
      return sheet(groupId, date)
    }),

    /** Removes a day recorded by mistake. */
    removeDay: db.transaction((groupId, date) => {
      requireGroup(groupId)
      return { removed: statements.removeDay.run(groupId, date).changes }
    }),

    history(groupId, { from = null, to = null } = {}) {
      const group = requireGroup(groupId)
      return {
        group,
        days: statements.history.all({ groupId, from, to }).map((d) => ({
          date: d.lesson_date,
          present: d.present,
          late: d.late,
          absent: d.absent,
          total: d.total,
          rate: rate(d),
        })),
      }
    },

    /** Monthly report (TZ §11): students × lesson days, with totals per student. */
    report(groupId, period) {
      const group = requireGroup(groupId)
      const { from, to } = periodBounds(period)
      const params = { groupId, from, to }
      const dates = statements.reportDates.all(params)
      const marks = new Map()
      for (const m of statements.reportMarks.all(params)) marks.set(`${m.student_id}:${m.lesson_date}`, m.status)
      const totals = { present: 0, late: 0, absent: 0, total: 0 }
      const students = statements.reportStudents.all(params).map((s) => {
        const row = { present: 0, late: 0, absent: 0, total: 0 }
        const days = dates.map((date) => {
          const status = marks.get(`${s.id}:${date}`) ?? null
          if (status) {
            row[status] += 1
            row.total += 1
          }
          return status
        })
        for (const key of Object.keys(totals)) totals[key] += row[key]
        return { id: s.id, fullName: s.full_name, days, ...row, rate: rate(row) }
      })
      return { group, period, dates, students, totals: { ...totals, rate: rate(totals) } }
    },
  }
}
