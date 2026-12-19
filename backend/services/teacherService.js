import { notFound } from '../utils/AppError.js'
import { bool, phoneMatches, searchParams } from '../utils/sql.js'
import { pageResult, pageWindow } from '../utils/pagination.js'

const toTeacher = (r) => ({
  id: r.id,
  fullName: r.full_name,
  phone: r.phone,
  specialization: r.specialization,
  experience: r.experience,
  hiredDate: r.hired_date,
  bio: r.bio,
  status: r.status,
  isPublic: r.is_public === 1,
  photoUrl: r.photo_path ?? null,
  groupCount: r.group_count,
  studentCount: r.student_count,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

// Active groups and the distinct students currently in them.
const COUNTS = `
  (SELECT COUNT(*) FROM groups g WHERE g.teacher_id = t.id AND g.status <> 'finished') AS group_count,
  (SELECT COUNT(DISTINCT gs.student_id) FROM group_students gs JOIN groups g ON g.id = gs.group_id
    WHERE g.teacher_id = t.id AND g.status <> 'finished' AND gs.left_date IS NULL) AS student_count`

const FILTER = `WHERE (@q = '' OR t.full_name LIKE @like ESCAPE '\\' OR t.specialization LIKE @like ESCAPE '\\' OR ${phoneMatches('t.phone')})
  AND (@status IS NULL OR t.status = @status)`

/** Teachers (TZ §8). Teachers have no login accounts. */
export function createTeacherService({ db, uploads }) {
  const statements = {
    list: db.prepare(`SELECT t.*, ${COUNTS} FROM teachers t ${FILTER}
      ORDER BY t.status = 'inactive', t.full_name COLLATE NOCASE LIMIT @limit OFFSET @offset`),
    count: db.prepare(`SELECT COUNT(*) FROM teachers t ${FILTER}`).pluck(),
    options: db.prepare("SELECT id, full_name, specialization, status FROM teachers ORDER BY status = 'inactive', full_name COLLATE NOCASE"),
    get: db.prepare(`SELECT t.*, ${COUNTS} FROM teachers t WHERE t.id = ?`),
    groups: db.prepare(`
      SELECT g.id, g.name, g.status, g.lesson_days, g.start_time, g.end_time, g.room,
             c.id AS course_id, c.name AS course_name,
             (SELECT COUNT(*) FROM group_students gs WHERE gs.group_id = g.id AND gs.left_date IS NULL) AS student_count
      FROM groups g JOIN courses c ON c.id = g.course_id
      WHERE g.teacher_id = ? ORDER BY g.status = 'finished', g.start_time, g.name COLLATE NOCASE`),
    insert: db.prepare(`INSERT INTO teachers (full_name, phone, specialization, experience, hired_date, bio, status, is_public)
      VALUES (@fullName, @phone, @specialization, @experience, @hiredDate, @bio, @status, @isPublic)`),
    update: db.prepare(`UPDATE teachers SET full_name = @fullName, phone = @phone, specialization = @specialization,
      experience = @experience, hired_date = @hiredDate, bio = @bio, status = @status, is_public = @isPublic, updated_at = CURRENT_TIMESTAMP
      WHERE id = @id`),
    activeGroups: db.prepare("SELECT COUNT(*) FROM groups WHERE teacher_id = ? AND status <> 'finished'").pluck(),
    remove: db.prepare('DELETE FROM teachers WHERE id = ?'),
    setPhoto: db.prepare('UPDATE teachers SET photo_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'),
    published: db.prepare(`SELECT id, full_name, specialization, experience, bio, photo_path FROM teachers
      WHERE status = 'active' AND is_public = 1 ORDER BY full_name COLLATE NOCASE`),
  }

  const row = (input) => ({ ...input, isPublic: bool(input.isPublic) })

  const removeRow = db.transaction((id) => {
    const teacher = statements.get.get(id)
    if (!teacher) throw notFound('O‘qituvchi topilmadi.')
    const unassignedGroups = statements.activeGroups.get(id)
    statements.remove.run(id)
    return { unassignedGroups, photoPath: teacher.photo_path }
  })

  function get(id) {
    const teacher = statements.get.get(id)
    if (!teacher) throw notFound('O‘qituvchi topilmadi.')
    return {
      ...toTeacher(teacher),
      groups: statements.groups.all(id).map((g) => ({
        id: g.id,
        name: g.name,
        status: g.status,
        lessonDays: g.lesson_days.split(',').map(Number),
        startTime: g.start_time,
        endTime: g.end_time,
        room: g.room,
        courseId: g.course_id,
        courseName: g.course_name,
        studentCount: g.student_count,
      })),
    }
  }

  return {
    list(query) {
      const params = { ...searchParams(query.q), status: query.status ?? null }
      const items = statements.list.all({ ...params, ...pageWindow(query) }).map(toTeacher)
      return pageResult(items, statements.count.get(params), query)
    },
    options: () =>
      statements.options.all().map((t) => ({ id: t.id, fullName: t.full_name, specialization: t.specialization, status: t.status })),
    get,
    create: db.transaction((input) => get(Number(statements.insert.run(row(input)).lastInsertRowid))),
    update: db.transaction((id, input) => {
      if (!statements.get.get(id)) throw notFound('O‘qituvchi topilmadi.')
      statements.update.run({ ...row(input), id })
      return get(id)
    }),
    /** Deleting a teacher keeps their groups; those groups are left without a teacher. */
    remove(id) {
      const { unassignedGroups, photoPath } = removeRow(id)
      uploads?.remove(photoPath)
      return { unassignedGroups }
    },

    /** Replaces the photo (a data URL from the browser); the old file is deleted. */
    setPhoto(id, image) {
      const current = statements.get.get(id)
      if (!current) throw notFound('O‘qituvchi topilmadi.')
      const photoPath = uploads.saveImage(image, 'teacher')
      try {
        statements.setPhoto.run(photoPath, id)
      } catch (error) {
        uploads.remove(photoPath)
        throw error
      }
      uploads.remove(current.photo_path)
      return get(id)
    },

    removePhoto(id) {
      const current = statements.get.get(id)
      if (!current) throw notFound('O‘qituvchi topilmadi.')
      statements.setPhoto.run(null, id)
      uploads.remove(current.photo_path)
      return get(id)
    },

    /** Active teachers marked "show on the website" (TZ §4). */
    published: () =>
      statements.published.all().map((t) => ({
        id: t.id,
        fullName: t.full_name,
        specialization: t.specialization,
        experience: t.experience,
        bio: t.bio,
        photoUrl: t.photo_path ?? null,
      })),
  }
}
