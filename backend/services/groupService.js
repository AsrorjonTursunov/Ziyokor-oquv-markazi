import { AppError, conflict, notFound } from '../utils/AppError.js'
import { containsPattern } from '../utils/sql.js'
import { pageResult, pageWindow } from '../utils/pagination.js'
import { balanceOf, lessonDays, monthlyAmountSql } from './sqlFragments.js'

const toGroup = (r) => ({
  id: r.id,
  name: r.name,
  courseId: r.course_id,
  courseName: r.course_name,
  coursePrice: r.course_price,
  teacherId: r.teacher_id,
  teacherName: r.teacher_name,
  lessonDays: lessonDays(r.lesson_days),
  startTime: r.start_time,
  endTime: r.end_time,
  room: r.room,
  capacity: r.capacity,
  startDate: r.start_date,
  status: r.status,
  studentCount: r.student_count,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

const SELECT = `
  SELECT g.*, c.name AS course_name, c.monthly_price AS course_price, t.full_name AS teacher_name,
         (SELECT COUNT(*) FROM group_students gs WHERE gs.group_id = g.id AND gs.left_date IS NULL) AS student_count
  FROM groups g
  JOIN courses c ON c.id = g.course_id
  LEFT JOIN teachers t ON t.id = g.teacher_id`

const FILTER = `WHERE (@q = '' OR g.name LIKE @like ESCAPE '\\' OR c.name LIKE @like ESCAPE '\\' OR t.full_name LIKE @like ESCAPE '\\')
  AND (@status IS NULL OR g.status = @status)
  AND (@courseId IS NULL OR g.course_id = @courseId)
  AND (@teacherId IS NULL OR g.teacher_id = @teacherId)`

const toMember = (r) => ({
  enrollmentId: r.enrollment_id,
  studentId: r.student_id,
  fullName: r.full_name,
  phone: r.phone,
  studentStatus: r.student_status,
  joinedDate: r.joined_date,
  leftDate: r.left_date,
  monthlyFee: r.monthly_fee,
  discountType: r.discount_type,
  discountValue: r.discount_value,
  monthlyAmount: r.monthly_amount,
  balance: r.balance,
})

/** Groups (TZ §10): schedule, teacher, members. */
export function createGroupService({ db, enrollments, billing }) {
  const statements = {
    list: db.prepare(`${SELECT} ${FILTER}
      ORDER BY CASE g.status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END, g.name COLLATE NOCASE
      LIMIT @limit OFFSET @offset`),
    count: db.prepare(`SELECT COUNT(*) FROM groups g JOIN courses c ON c.id = g.course_id LEFT JOIN teachers t ON t.id = g.teacher_id ${FILTER}`).pluck(),
    options: db.prepare(`${SELECT} ORDER BY g.status = 'finished', g.name COLLATE NOCASE`),
    get: db.prepare(`${SELECT} WHERE g.id = ?`),
    members: db.prepare(`
      SELECT gs.id AS enrollment_id, gs.student_id, gs.joined_date, gs.left_date, gs.monthly_fee,
             gs.discount_type, gs.discount_value, ${monthlyAmountSql} AS monthly_amount,
             s.full_name, s.phone, s.status AS student_status, ${balanceOf('s.id')} AS balance
      FROM group_students gs JOIN students s ON s.id = gs.student_id
      WHERE gs.group_id = @id AND ((@open = 1 AND gs.left_date IS NULL) OR (@open = 0 AND gs.left_date IS NOT NULL))
      ORDER BY CASE WHEN @open = 1 THEN s.full_name END COLLATE NOCASE, gs.left_date DESC`),
    nameTaken: db.prepare('SELECT 1 FROM groups WHERE name = ? AND id <> ?').pluck(),
    course: db.prepare('SELECT id, status FROM courses WHERE id = ?'),
    teacher: db.prepare('SELECT id, status FROM teachers WHERE id = ?'),
    // Active groups that share the teacher or the room, for the timetable check.
    sameTeacherOrRoom: db.prepare(`SELECT id, name, teacher_id, room, lesson_days, start_time, end_time FROM groups
      WHERE status = 'active' AND id <> @id AND (teacher_id = @teacherId OR (@room <> '' AND room = @room COLLATE NOCASE))`),
    history: db.prepare(`SELECT
      (SELECT COUNT(*) FROM group_students WHERE group_id = @id) AS enrollments,
      (SELECT COUNT(*) FROM attendance WHERE group_id = @id) AS attendance`),
    insert: db.prepare(`INSERT INTO groups (name, course_id, teacher_id, lesson_days, start_time, end_time, room, capacity, start_date, status)
      VALUES (@name, @courseId, @teacherId, @lessonDays, @startTime, @endTime, @room, @capacity, @startDate, @status)`),
    update: db.prepare(`UPDATE groups SET name = @name, course_id = @courseId, teacher_id = @teacherId, lesson_days = @lessonDays,
      start_time = @startTime, end_time = @endTime, room = @room, capacity = @capacity, start_date = @startDate,
      status = @status, updated_at = CURRENT_TIMESTAMP WHERE id = @id`),
    remove: db.prepare('DELETE FROM groups WHERE id = ?'),
  }

  const fieldConflict = (field, message, code = 'CONFLICT') => new AppError(409, message, { code, fields: { [field]: message } })

  function checkReferences(input) {
    const course = statements.course.get(input.courseId)
    if (!course) throw fieldConflict('courseId', 'Tanlangan kurs topilmadi.', 'NOT_FOUND')
    if (input.teacherId !== null && !statements.teacher.get(input.teacherId)) {
      throw fieldConflict('teacherId', 'Tanlangan o‘qituvchi topilmadi.', 'NOT_FOUND')
    }
  }

  /** A teacher or a room cannot hold two active groups at overlapping times on the same day. */
  function checkTimetable(input, id = 0) {
    if (input.status !== 'active') return
    const others = statements.sameTeacherOrRoom.all({ id, teacherId: input.teacherId ?? -1, room: input.room })
    for (const other of others) {
      const sharesDay = lessonDays(other.lesson_days).some((day) => input.lessonDays.includes(day))
      const overlaps = input.startTime < other.end_time && other.start_time < input.endTime
      if (!sharesDay || !overlaps) continue
      const time = `${other.start_time}–${other.end_time}`
      if (input.teacherId !== null && other.teacher_id === input.teacherId) {
        throw fieldConflict('teacherId', `O‘qituvchining shu vaqtda “${other.name}” guruhida darsi bor (${time}).`, 'SCHEDULE_CONFLICT')
      }
      if (input.room && other.room.toLowerCase() === input.room.toLowerCase()) {
        throw fieldConflict('room', `Bu xonada shu vaqtda “${other.name}” guruhining darsi bor (${time}).`, 'SCHEDULE_CONFLICT')
      }
    }
  }

  function prepare(input, id = 0) {
    if (statements.nameTaken.get(input.name, id)) throw fieldConflict('name', 'Bu nomdagi guruh allaqachon mavjud.', 'DUPLICATE')
    checkReferences(input)
    checkTimetable(input, id)
    return { ...input, lessonDays: input.lessonDays.join(',') }
  }

  function get(id) {
    const group = statements.get.get(id)
    if (!group) throw notFound('Guruh topilmadi.')
    return {
      ...toGroup(group),
      members: statements.members.all({ id, open: 1 }).map(toMember),
      formerMembers: statements.members.all({ id, open: 0 }).map(toMember),
    }
  }

  return {
    list(query) {
      const params = {
        q: query.q,
        like: containsPattern(query.q),
        status: query.status ?? null,
        courseId: query.courseId ?? null,
        teacherId: query.teacherId ?? null,
      }
      const items = statements.list.all({ ...params, ...pageWindow(query) }).map(toGroup)
      return pageResult(items, statements.count.get(params), query)
    },
    options: () => statements.options.all().map(toGroup),
    get,
    create: db.transaction((input) => get(Number(statements.insert.run(prepare(input)).lastInsertRowid))),
    update: db.transaction((id, input) => {
      const current = statements.get.get(id)
      if (!current) throw notFound('Guruh topilmadi.')
      if (input.courseId !== current.course_id && statements.history.get({ id }).enrollments > 0) {
        throw fieldConflict('courseId', 'Guruhda o‘quvchilar tarixi bor, kursini o‘zgartirib bo‘lmaydi. Yangi guruh oching.')
      }
      statements.update.run({ ...prepare(input, id), id })
      // A finished group has no members; a resumed group is charged for the current month.
      if (input.status === 'finished' && current.status !== 'finished') enrollments.closeAllForGroup(id)
      if (input.status === 'active' && current.status !== 'active') billing.ensureSynced({ force: true })
      return get(id)
    }),
    remove: db.transaction((id) => {
      if (!statements.get.get(id)) throw notFound('Guruh topilmadi.')
      const history = statements.history.get({ id })
      if (history.enrollments > 0 || history.attendance > 0) {
        throw conflict('Guruhda o‘quvchilar yoki davomat tarixi bor. O‘chirish o‘rniga guruhni “Tugagan” holatiga o‘tkazing.', { code: 'IN_USE' })
      }
      statements.remove.run(id)
    }),
  }
}
