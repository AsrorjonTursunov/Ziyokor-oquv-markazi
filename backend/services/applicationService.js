import { conflict } from '../utils/AppError.js'

export function createApplicationService({ db, notifications }) {
  const statements = {
    // Same rule as stage 1: one application per phone and course every 10 minutes.
    recentDuplicate: db.prepare(`SELECT 1 FROM applications
      WHERE phone = ? AND course_name = ? AND created_at > datetime('now', '-10 minutes')`),
    activeCourse: db.prepare("SELECT id FROM courses WHERE name = ? AND status = 'active'").pluck(),
    insert: db.prepare('INSERT INTO applications (name, phone, course_name, course_id, note) VALUES (?, ?, ?, ?, ?)'),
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

  return { submit }
}
