import { conflict, notFound } from '../utils/AppError.js'
import { jsonList, phoneMatches, searchParams } from '../utils/sql.js'
import { pageResult, pageWindow } from '../utils/pagination.js'
import { balanceOf, lessonDays, monthlyAmountSql } from './sqlFragments.js'

const toStudent = (r) => ({
  id: r.id,
  fullName: r.full_name,
  phone: r.phone,
  parentName: r.parent_name,
  parentPhone: r.parent_phone,
  birthDate: r.birth_date,
  enrolledDate: r.enrolled_date,
  status: r.status,
  notes: r.notes,
  balance: r.balance,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

// Current groups of a student as JSON: [{ id, name, courseId, courseName }]
const CURRENT_GROUPS = `(
  SELECT json_group_array(json_object('id', g.id, 'name', g.name, 'courseId', c.id, 'courseName', c.name))
  FROM group_students gs JOIN groups g ON g.id = gs.group_id JOIN courses c ON c.id = g.course_id
  WHERE gs.student_id = s.id AND gs.left_date IS NULL)`

const FILTER = `WHERE (@q = '' OR s.full_name LIKE @like ESCAPE '\\' OR ${phoneMatches('s.phone')} OR ${phoneMatches('s.parent_phone')})
  AND (@status IS NULL OR s.status = @status)
  AND (@groupId IS NULL OR EXISTS (SELECT 1 FROM group_students gs
        WHERE gs.student_id = s.id AND gs.group_id = @groupId AND gs.left_date IS NULL))
  AND (@courseId IS NULL OR EXISTS (SELECT 1 FROM group_students gs JOIN groups g ON g.id = gs.group_id
        WHERE gs.student_id = s.id AND g.course_id = @courseId AND gs.left_date IS NULL))
  AND (@debt = 0 OR ${balanceOf('s.id')} > 0)`

const SORTS = {
  name: 's.full_name COLLATE NOCASE, s.id',
  newest: 's.enrolled_date DESC, s.id DESC',
  debt: 'balance DESC, s.full_name COLLATE NOCASE',
}

/** Splits completed payments over the charges, oldest month first (TZ §12 monthly schedule). */
export function allocatePayments(charges, totalPaid) {
  let credit = totalPaid
  const rows = [...charges]
    .sort((a, b) => a.period.localeCompare(b.period) || a.id - b.id)
    .map((charge) => {
      if (charge.status !== 'active') return { ...charge, paid: 0, remaining: 0, state: 'cancelled' }
      const paid = Math.min(credit, charge.amount)
      credit -= paid
      const remaining = charge.amount - paid
      return { ...charge, paid, remaining, state: remaining === 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid' }
    })
  return { rows: rows.reverse(), credit }
}

/** Students (TZ §7) and the student profile. */
export function createStudentService({ db, billing, enrollments, notifications, uploads }) {
  const statements = {
    list: (sort) =>
      db.prepare(`SELECT s.*, ${balanceOf('s.id')} AS balance, ${CURRENT_GROUPS} AS groups_json
        FROM students s ${FILTER} ORDER BY ${SORTS[sort]} LIMIT @limit OFFSET @offset`),
    count: db.prepare(`SELECT COUNT(*) FROM students s ${FILTER}`).pluck(),
    options: db.prepare(`SELECT s.id, s.full_name, s.phone, s.status, ${balanceOf('s.id')} AS balance FROM students s
      WHERE (@q = '' OR s.full_name LIKE @like ESCAPE '\\' OR ${phoneMatches('s.phone')})
        AND (@status IS NULL OR s.status = @status)
        AND (@excludeGroupId IS NULL OR NOT EXISTS (SELECT 1 FROM group_students gs
              WHERE gs.student_id = s.id AND gs.group_id = @excludeGroupId AND gs.left_date IS NULL))
      ORDER BY s.status = 'inactive', s.full_name COLLATE NOCASE LIMIT 20`),
    get: db.prepare(`SELECT s.*, ${balanceOf('s.id')} AS balance FROM students s WHERE s.id = ?`),
    enrollments: db.prepare(`
      SELECT gs.*, ${monthlyAmountSql} AS monthly_amount,
             g.name AS group_name, g.status AS group_status, g.lesson_days, g.start_time, g.end_time, g.room,
             c.id AS course_id, c.name AS course_name, t.id AS teacher_id, t.full_name AS teacher_name
      FROM group_students gs
      JOIN groups g ON g.id = gs.group_id
      JOIN courses c ON c.id = g.course_id
      LEFT JOIN teachers t ON t.id = g.teacher_id
      WHERE gs.student_id = ?
      ORDER BY gs.left_date IS NOT NULL, gs.joined_date DESC, gs.id DESC`),
    attendanceSummary: db.prepare(`SELECT
        COALESCE(SUM(status = 'present'), 0) AS present,
        COALESCE(SUM(status = 'late'), 0) AS late,
        COALESCE(SUM(status = 'absent'), 0) AS absent,
        COUNT(*) AS total
      FROM attendance WHERE student_id = ?`),
    attendanceRecent: db.prepare(`SELECT a.id, a.lesson_date, a.status, a.note, g.id AS group_id, g.name AS group_name
      FROM attendance a JOIN groups g ON g.id = a.group_id
      WHERE a.student_id = ? ORDER BY a.lesson_date DESC, a.id DESC LIMIT 60`),
    payments: db.prepare(`SELECT id, amount, paid_date, method, note, status, cancelled_at, cancel_reason, created_at
      FROM payments WHERE student_id = ? ORDER BY paid_date DESC, id DESC LIMIT 200`),
    paidTotal: db.prepare("SELECT COALESCE(SUM(amount), 0) FROM payments WHERE student_id = ? AND status = 'completed'").pluck(),
    charges: db.prepare(`SELECT ch.id, ch.period, ch.base_amount, ch.discount_amount, ch.amount, ch.status, ch.note,
             c.name AS course_name, g.name AS group_name
      FROM charges ch JOIN courses c ON c.id = ch.course_id LEFT JOIN groups g ON g.id = ch.group_id
      WHERE ch.student_id = ?`),
    results: db.prepare(`SELECT id, exam_type, exam_name, subject, exam_date, listening, reading, writing, speaking, overall, cefr_level, grade, note, is_public, certificate_path
      FROM results WHERE student_id = ? ORDER BY exam_date DESC, id DESC`),
    insert: db.prepare(`INSERT INTO students (full_name, phone, parent_name, parent_phone, birth_date, enrolled_date, notes)
      VALUES (@fullName, @phone, @parentName, @parentPhone, @birthDate, @enrolledDate, @notes)`),
    update: db.prepare(`UPDATE students SET full_name = @fullName, phone = @phone, parent_name = @parentName,
      parent_phone = @parentPhone, birth_date = @birthDate, enrolled_date = @enrolledDate, notes = @notes,
      updated_at = CURRENT_TIMESTAMP WHERE id = @id`),
    setStatus: db.prepare('UPDATE students SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'),
    application: db.prepare('SELECT id, student_id FROM applications WHERE id = ?'),
    linkApplication: db.prepare(`UPDATE applications SET student_id = ?, status = 'accepted', updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`),
    paymentCount: db.prepare('SELECT COUNT(*) FROM payments WHERE student_id = ?').pluck(),
    certificates: db.prepare('SELECT certificate_path FROM results WHERE student_id = ? AND certificate_path IS NOT NULL').pluck(),
    dropCharges: db.prepare('DELETE FROM charges WHERE student_id = ?'),
    remove: db.prepare('DELETE FROM students WHERE id = ?'),
  }
  const listStatements = Object.fromEntries(Object.keys(SORTS).map((sort) => [sort, statements.list(sort)]))

  const filterParams = (query) => ({
    ...searchParams(query.q),
    status: query.status ?? null,
    groupId: query.groupId ?? null,
    courseId: query.courseId ?? null,
    debt: query.debt ? 1 : 0,
  })

  function requireStudent(id) {
    const student = statements.get.get(id)
    if (!student) throw notFound('O‘quvchi topilmadi.')
    return student
  }

  /** The full profile (TZ §7): groups, teachers, attendance, payments, monthly schedule, debt, results. */
  function get(id) {
    billing.ensureSynced()
    const student = requireStudent(id)
    const attendance = statements.attendanceSummary.get(id)
    const charges = statements.charges.all(id).map((c) => ({
      id: c.id,
      period: c.period,
      courseName: c.course_name,
      groupName: c.group_name,
      baseAmount: c.base_amount,
      discountAmount: c.discount_amount,
      amount: c.amount,
      status: c.status,
      note: c.note,
    }))
    const paid = statements.paidTotal.get(id)
    const schedule = allocatePayments(charges, paid)
    const charged = charges.filter((c) => c.status === 'active').reduce((sum, c) => sum + c.amount, 0)

    return {
      ...toStudent(student),
      enrollments: statements.enrollments.all(id).map((e) => ({
        id: e.id,
        groupId: e.group_id,
        groupName: e.group_name,
        groupStatus: e.group_status,
        courseId: e.course_id,
        courseName: e.course_name,
        teacherId: e.teacher_id,
        teacherName: e.teacher_name,
        lessonDays: lessonDays(e.lesson_days),
        startTime: e.start_time,
        endTime: e.end_time,
        room: e.room,
        joinedDate: e.joined_date,
        leftDate: e.left_date,
        monthlyFee: e.monthly_fee,
        discountType: e.discount_type,
        discountValue: e.discount_value,
        monthlyAmount: e.monthly_amount,
      })),
      attendance: {
        ...attendance,
        rate: attendance.total ? Math.round(((attendance.present + attendance.late) / attendance.total) * 100) : null,
        recent: statements.attendanceRecent.all(id).map((a) => ({
          id: a.id,
          lessonDate: a.lesson_date,
          status: a.status,
          note: a.note,
          groupId: a.group_id,
          groupName: a.group_name,
        })),
      },
      payments: statements.payments.all(id).map((p) => ({
        id: p.id,
        amount: p.amount,
        paidDate: p.paid_date,
        method: p.method,
        note: p.note,
        status: p.status,
        cancelledAt: p.cancelled_at,
        cancelReason: p.cancel_reason,
        createdAt: p.created_at,
      })),
      finance: { charged, paid, balance: charged - paid, credit: schedule.credit },
      schedule: schedule.rows,
      results: statements.results.all(id).map((r) => ({
        id: r.id,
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
      })),
    }
  }

  const removeRow = db.transaction((id) => {
    requireStudent(id)
    if (statements.paymentCount.get(id) > 0) {
      throw conflict('O‘quvchining to‘lovlar tarixi bor. O‘chirish o‘rniga uni “Nofaol” holatiga o‘tkazing.', { code: 'HAS_PAYMENTS' })
    }
    const certificates = statements.certificates.all(id)
    statements.dropCharges.run(id)
    statements.remove.run(id)
    return certificates
  })

  return {
    list(query) {
      billing.ensureSynced()
      const params = filterParams(query)
      const items = listStatements[query.sort].all({ ...params, ...pageWindow(query) }).map((r) => ({
        ...toStudent(r),
        groups: jsonList(r.groups_json),
      }))
      return pageResult(items, statements.count.get(params), query)
    },

    options: (query) =>
      statements.options
        .all({ ...searchParams(query.q), status: query.status ?? null, excludeGroupId: query.excludeGroupId ?? null })
        .map((s) => ({ id: s.id, fullName: s.full_name, phone: s.phone, status: s.status, balance: s.balance })),

    get,

    /** Creates the student, optionally enrolls them and links the application they came from. */
    create: db.transaction(({ enrollment, applicationId, ...input }) => {
      if (applicationId) {
        const application = statements.application.get(applicationId)
        if (!application) throw notFound('Ariza topilmadi.')
        if (application.student_id) throw conflict('Bu arizadan o‘quvchi allaqachon yaratilgan.', { code: 'APPLICATION_LINKED' })
      }
      const id = Number(statements.insert.run(input).lastInsertRowid)
      if (enrollment) enrollments.enroll({ ...enrollment, studentId: id })
      if (applicationId) statements.linkApplication.run(id, applicationId)
      notifications.create({
        type: 'new_student',
        title: 'Yangi o‘quvchi',
        message: input.fullName,
        link: `/admin/students/${id}`,
        dedupeKey: `student:${id}`,
      })
      return get(id)
    }),

    update: db.transaction((id, input) => {
      requireStudent(id)
      statements.update.run({ ...input, id })
      return get(id)
    }),

    /** An inactive student leaves every group today, so no new months are charged. */
    setStatus: db.transaction((id, status) => {
      const student = requireStudent(id)
      let closedEnrollments = 0
      if (status !== student.status) {
        statements.setStatus.run(status, id)
        if (status === 'inactive') closedEnrollments = enrollments.closeAllForStudent(id)
      }
      return { student: get(id), closedEnrollments }
    }),

    /** Only for records without payment history; everyone else is made inactive instead. */
    remove(id) {
      // Their results go with them (ON DELETE CASCADE); certificate files are removed after the commit.
      const certificates = removeRow(id)
      for (const file of certificates) uploads?.remove(file)
    },
  }
}
