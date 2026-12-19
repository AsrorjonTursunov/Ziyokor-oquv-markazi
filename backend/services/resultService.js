import { AppError, notFound } from '../utils/AppError.js'
import { phoneMatches, searchParams } from '../utils/sql.js'
import { pageResult, pageWindow } from '../utils/pagination.js'

const toResult = (r) => ({
  id: r.id,
  studentId: r.student_id,
  studentName: r.student_name,
  studentPhone: r.student_phone,
  examType: r.exam_type,
  examName: r.exam_name,
  subject: r.subject,
  examDate: r.exam_date,
  listening: r.listening,
  reading: r.reading,
  writing: r.writing,
  speaking: r.speaking,
  overall: r.overall,
  cefrLevel: r.cefr_level,
  grade: r.grade,
  note: r.note,
  isPublic: r.is_public === 1,
  certificateUrl: r.certificate_path ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

const SELECT = `SELECT r.*, s.full_name AS student_name, s.phone AS student_phone
  FROM results r JOIN students s ON s.id = r.student_id`

const FILTER = `WHERE (@q = '' OR s.full_name LIKE @like ESCAPE '\\' OR r.exam_name LIKE @like ESCAPE '\\' OR ${phoneMatches('s.phone')})
  AND (@studentId IS NULL OR r.student_id = @studentId)
  AND (@type IS NULL OR r.exam_type = @type)
  AND (@cefr IS NULL OR r.cefr_level = @cefr)
  AND (@published = 0 OR r.is_public = 1)
  AND (@from IS NULL OR r.exam_date >= @from)
  AND (@to IS NULL OR r.exam_date <= @to)`

/** "Aziza Karimova" → "Aziza K." (the public website never shows full names). */
export function publicName(fullName) {
  const [first, ...rest] = fullName.trim().split(/\s+/)
  const last = rest.at(-1)
  return last ? `${first} ${last[0].toUpperCase()}.` : first
}

/** Exam results (TZ §14). Published results appear on the website (TZ §4). */
export function createResultService({ db, clock, uploads }) {
  const statements = {
    student: db.prepare('SELECT id FROM students WHERE id = ?'),
    get: db.prepare(`${SELECT} WHERE r.id = ?`),
    list: db.prepare(`${SELECT} ${FILTER} ORDER BY r.exam_date DESC, r.id DESC LIMIT @limit OFFSET @offset`),
    count: db.prepare(`SELECT COUNT(*) FROM results r JOIN students s ON s.id = r.student_id ${FILTER}`).pluck(),
    levels: db.prepare(`SELECT cefr_level AS level, COUNT(*) AS total FROM results
      WHERE cefr_level IS NOT NULL GROUP BY cefr_level`),
    insert: db.prepare(`INSERT INTO results (student_id, exam_type, exam_name, subject, exam_date, listening, reading, writing, speaking, overall, cefr_level, grade, note, is_public)
      VALUES (@studentId, @examType, @examName, @subject, @examDate, @listening, @reading, @writing, @speaking, @overall, @cefrLevel, @grade, @note, @isPublic)`),
    update: db.prepare(`UPDATE results SET student_id = @studentId, exam_type = @examType, exam_name = @examName, subject = @subject,
        exam_date = @examDate, listening = @listening, reading = @reading, writing = @writing, speaking = @speaking, overall = @overall,
        cefr_level = @cefrLevel, grade = @grade, note = @note, is_public = @isPublic, updated_at = CURRENT_TIMESTAMP
      WHERE id = @id`),
    remove: db.prepare('DELETE FROM results WHERE id = ?'),
    setCertificate: db.prepare('UPDATE results SET certificate_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'),
    published: db.prepare(`${SELECT} WHERE r.is_public = 1 ORDER BY r.exam_date DESC, r.id DESC LIMIT ?`),
  }

  function get(id) {
    const row = statements.get.get(id)
    if (!row) throw notFound('Natija topilmadi.')
    return toResult(row)
  }

  function checkInput(input) {
    if (!statements.student.get(input.studentId)) {
      throw new AppError(400, 'O‘quvchi topilmadi.', { code: 'VALIDATION_ERROR', fields: { studentId: 'O‘quvchi topilmadi.' } })
    }
    if (input.examDate > clock.today()) {
      throw new AppError(400, 'Imtihon sanasi kelajakda bo‘lmasin.', { code: 'VALIDATION_ERROR', fields: { examDate: 'Imtihon sanasi kelajakda bo‘lmasin.' } })
    }
    return { ...input, isPublic: input.isPublic ? 1 : 0 }
  }

  return {
    get,

    list(query) {
      const params = {
        ...searchParams(query.q),
        studentId: query.studentId ?? null,
        type: query.type ?? null,
        cefr: query.cefr ?? null,
        published: query.published ? 1 : 0,
        from: query.from ?? null,
        to: query.to ?? null,
      }
      const items = statements.list.all({ ...params, ...pageWindow(query) }).map(toResult)
      const levels = Object.fromEntries(statements.levels.all().map((l) => [l.level, l.total]))
      return { ...pageResult(items, statements.count.get(params), query), levels }
    },

    create(input) {
      const id = Number(statements.insert.run(checkInput(input)).lastInsertRowid)
      return get(id)
    },

    update: db.transaction((id, input) => {
      get(id)
      statements.update.run({ ...checkInput(input), id })
      return get(id)
    }),

    remove(id) {
      const { certificateUrl } = get(id)
      statements.remove.run(id)
      uploads?.remove(certificateUrl)
    },

    /** Replaces the certificate photo (a data URL from the browser); the old file is deleted. */
    setCertificate(id, image) {
      const previous = get(id).certificateUrl
      const file = uploads.saveImage(image, 'certificate')
      try {
        statements.setCertificate.run(file, id)
      } catch (error) {
        uploads.remove(file)
        throw error
      }
      uploads.remove(previous)
      return get(id)
    },

    removeCertificate(id) {
      const previous = get(id).certificateUrl
      statements.setCertificate.run(null, id)
      uploads.remove(previous)
      return get(id)
    },

    /** Published results for the website, with shortened names (the site groups them by type). */
    published(limit = 24) {
      return statements.published.all(limit).map((r) => ({
        id: r.id,
        name: publicName(r.student_name),
        examType: r.exam_type,
        examName: r.exam_name,
        subject: r.subject,
        examDate: r.exam_date,
        listening: r.listening,
        reading: r.reading,
        writing: r.writing,
        speaking: r.speaking,
        overall: r.overall,
        cefrLevel: r.cefr_level,
        grade: r.grade,
        certificateUrl: r.certificate_path ?? null,
      }))
    },
  }
}
