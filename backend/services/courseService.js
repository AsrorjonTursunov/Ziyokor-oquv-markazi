import { AppError, conflict, notFound } from '../utils/AppError.js'
import { bool, containsPattern } from '../utils/sql.js'
import { pageResult, pageWindow } from '../utils/pagination.js'

const toCourse = (r) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  monthlyPrice: r.monthly_price,
  durationMonths: r.duration_months,
  status: r.status,
  isPublic: r.is_public === 1,
  groupCount: r.group_count,
  studentCount: r.student_count,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

const COUNTS = `
  (SELECT COUNT(*) FROM groups g WHERE g.course_id = c.id AND g.status <> 'finished') AS group_count,
  (SELECT COUNT(DISTINCT gs.student_id) FROM group_students gs JOIN groups g ON g.id = gs.group_id
    WHERE g.course_id = c.id AND gs.left_date IS NULL) AS student_count`

const FILTER = `WHERE (@q = '' OR c.name LIKE @like ESCAPE '\\' OR c.description LIKE @like ESCAPE '\\')
  AND (@status IS NULL OR c.status = @status)`

/** Courses (TZ §9). */
export function createCourseService({ db }) {
  const statements = {
    list: db.prepare(`SELECT c.*, ${COUNTS} FROM courses c ${FILTER}
      ORDER BY c.status = 'inactive', c.name COLLATE NOCASE LIMIT @limit OFFSET @offset`),
    count: db.prepare(`SELECT COUNT(*) FROM courses c ${FILTER}`).pluck(),
    options: db.prepare("SELECT id, name, monthly_price, status FROM courses ORDER BY status = 'inactive', name COLLATE NOCASE"),
    get: db.prepare(`SELECT c.*, ${COUNTS} FROM courses c WHERE c.id = ?`),
    groups: db.prepare(`
      SELECT g.id, g.name, g.status, g.lesson_days, g.start_time, g.end_time, g.capacity,
             t.id AS teacher_id, t.full_name AS teacher_name,
             (SELECT COUNT(*) FROM group_students gs WHERE gs.group_id = g.id AND gs.left_date IS NULL) AS student_count
      FROM groups g LEFT JOIN teachers t ON t.id = g.teacher_id
      WHERE g.course_id = ? ORDER BY g.status = 'finished', g.name COLLATE NOCASE`),
    nameTaken: db.prepare('SELECT 1 FROM courses WHERE name = ? AND id <> ?').pluck(),
    insert: db.prepare(`INSERT INTO courses (name, description, monthly_price, duration_months, status, is_public)
      VALUES (@name, @description, @monthlyPrice, @durationMonths, @status, @isPublic)`),
    update: db.prepare(`UPDATE courses SET name = @name, description = @description, monthly_price = @monthlyPrice,
      duration_months = @durationMonths, status = @status, is_public = @isPublic, updated_at = CURRENT_TIMESTAMP
      WHERE id = @id`),
    usage: db.prepare(`SELECT
      (SELECT COUNT(*) FROM groups WHERE course_id = @id) AS groups,
      (SELECT COUNT(*) FROM charges WHERE course_id = @id) AS charges`),
    remove: db.prepare('DELETE FROM courses WHERE id = ?'),
  }

  const assertNameFree = (name, id = 0) => {
    if (statements.nameTaken.get(name, id)) {
      throw new AppError(409, 'Bu nomdagi kurs allaqachon mavjud.', { code: 'DUPLICATE', fields: { name: 'Bu nomdagi kurs allaqachon mavjud.' } })
    }
  }

  const row = (input) => ({ ...input, isPublic: bool(input.isPublic) })

  function get(id) {
    const course = statements.get.get(id)
    if (!course) throw notFound('Kurs topilmadi.')
    return {
      ...toCourse(course),
      groups: statements.groups.all(id).map((g) => ({
        id: g.id,
        name: g.name,
        status: g.status,
        lessonDays: g.lesson_days.split(',').map(Number),
        startTime: g.start_time,
        endTime: g.end_time,
        capacity: g.capacity,
        teacherId: g.teacher_id,
        teacherName: g.teacher_name,
        studentCount: g.student_count,
      })),
    }
  }

  return {
    list(query) {
      const params = { q: query.q, like: containsPattern(query.q), status: query.status ?? null }
      const items = statements.list.all({ ...params, ...pageWindow(query) }).map(toCourse)
      return pageResult(items, statements.count.get(params), query)
    },
    options: () =>
      statements.options.all().map((c) => ({ id: c.id, name: c.name, monthlyPrice: c.monthly_price, status: c.status })),
    get,
    create: db.transaction((input) => {
      assertNameFree(input.name)
      const id = Number(statements.insert.run(row(input)).lastInsertRowid)
      return get(id)
    }),
    update: db.transaction((id, input) => {
      if (!statements.get.get(id)) throw notFound('Kurs topilmadi.')
      assertNameFree(input.name, id)
      // A new price applies to new enrollments only; enrolled students keep their fee.
      statements.update.run({ ...row(input), id })
      return get(id)
    }),
    remove: db.transaction((id) => {
      if (!statements.get.get(id)) throw notFound('Kurs topilmadi.')
      const usage = statements.usage.get({ id })
      if (usage.groups > 0) {
        throw conflict('Bu kursga guruhlar biriktirilgan. Avval guruhlarni o‘chiring yoki kursni “Nofaol” holatiga o‘tkazing.', { code: 'IN_USE' })
      }
      if (usage.charges > 0) {
        throw conflict('Bu kurs bo‘yicha to‘lov tarixi bor. Kursni o‘chirib bo‘lmaydi, uni “Nofaol” holatiga o‘tkazing.', { code: 'IN_USE' })
      }
      statements.remove.run(id)
    }),
  }
}
