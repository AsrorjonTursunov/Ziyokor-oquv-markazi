import { conflict, notFound } from '../utils/AppError.js'
import { phoneMatches, searchParams } from '../utils/sql.js'
import { pageResult, pageWindow } from '../utils/pagination.js'

const toApplication = (r) => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  courseName: r.course_name,
  courseId: r.course_id,
  note: r.note ?? '',
  status: r.status,
  adminNote: r.admin_note,
  studentId: r.student_id,
  studentName: r.student_name ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

const SELECT = `SELECT a.*, s.full_name AS student_name FROM applications a LEFT JOIN students s ON s.id = a.student_id`
const FILTER = `WHERE (@q = '' OR a.name LIKE @like ESCAPE '\\' OR a.course_name LIKE @like ESCAPE '\\' OR ${phoneMatches('a.phone')})
  AND (@status IS NULL OR a.status = @status)`

/** Website applications (TZ §4) and their handling in the admin panel (TZ §13). */
export function createApplicationService({ db, notifications }) {
  const statements = {
    // Same rule as stage 1: one application per phone and course every 10 minutes.
    recentDuplicate: db.prepare(`SELECT 1 FROM applications
      WHERE phone = ? AND course_name = ? AND created_at > datetime('now', '-10 minutes')`),
    activeCourse: db.prepare("SELECT id FROM courses WHERE name = ? AND status = 'active'").pluck(),
    insert: db.prepare('INSERT INTO applications (name, phone, course_name, course_id, note) VALUES (?, ?, ?, ?, ?)'),
    list: db.prepare(`${SELECT} ${FILTER} ORDER BY a.created_at DESC, a.id DESC LIMIT @limit OFFSET @offset`),
    count: db.prepare(`SELECT COUNT(*) FROM applications a ${FILTER}`).pluck(),
    counts: db.prepare('SELECT status, COUNT(*) AS total FROM applications GROUP BY status'),
    get: db.prepare(`${SELECT} WHERE a.id = ?`),
    update: db.prepare(`UPDATE applications SET status = @status, admin_note = @adminNote, updated_at = CURRENT_TIMESTAMP
      WHERE id = @id`),
    remove: db.prepare('DELETE FROM applications WHERE id = ?'),
    readNotification: db.prepare(`UPDATE notifications SET is_read = 1, read_at = CURRENT_TIMESTAMP
      WHERE dedupe_key = ? AND is_read = 0`),
  }

  /** Public website form (TZ §4). Saves the application and notifies the admin atomically. */
  const submit = db.transaction(({ name, phone, course, note }) => {
    if (statements.recentDuplicate.get(phone, course)) {
      throw conflict('Bu ariza allaqachon yuborilgan.', { code: 'DUPLICATE_APPLICATION' })
    }
    const courseId = statements.activeCourse.get(course) ?? null
    const id = Number(statements.insert.run(name, phone, course, courseId, note).lastInsertRowid)
    notifications.create({
      type: 'application',
      title: 'Yangi ariza',
      message: `${name} — ${course} (${phone})`,
      link: `/admin/applications?id=${id}`,
      dedupeKey: `application:${id}`,
    })
    return { id }
  })

  function get(id) {
    const row = statements.get.get(id)
    if (!row) throw notFound('Ariza topilmadi.')
    return toApplication(row)
  }

  return {
    submit,
    list(query) {
      const params = { ...searchParams(query.q), status: query.status ?? null }
      const items = statements.list.all({ ...params, ...pageWindow(query) }).map(toApplication)
      const counts = { new: 0, review: 0, accepted: 0, rejected: 0 }
      for (const row of statements.counts.all()) counts[row.status] = row.total
      return { ...pageResult(items, statements.count.get(params), query), counts }
    },
    get,
    /** Changes the status (new → review → accepted / rejected) and the admin's note. */
    update: db.transaction((id, { status, adminNote }) => {
      get(id)
      statements.update.run({ id, status, adminNote })
      // Once someone has looked at the application, its "new application" notice is done.
      if (status !== 'new') statements.readNotification.run(`application:${id}`)
      return get(id)
    }),
    remove: db.transaction((id) => {
      get(id)
      statements.remove.run(id)
      statements.readNotification.run(`application:${id}`)
    }),
  }
}
