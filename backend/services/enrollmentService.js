import { AppError, conflict, notFound } from '../utils/AppError.js'
import { discountAmount } from './billingService.js'

export const toEnrollment = (r) => ({
  id: r.id,
  groupId: r.group_id,
  studentId: r.student_id,
  joinedDate: r.joined_date,
  leftDate: r.left_date,
  monthlyFee: r.monthly_fee,
  discountType: r.discount_type,
  discountValue: r.discount_value,
  monthlyAmount: r.monthly_fee - discountAmount(r.monthly_fee, r.discount_type, r.discount_value),
})

/**
 * A student's stay in a group (TZ §7, §10): joining, changing the fee or discount,
 * leaving, and removing an enrollment entered by mistake. Every change keeps the
 * monthly charges in step through the billing service.
 */
export function createEnrollmentService({ db, clock, billing }) {
  const statements = {
    get: db.prepare('SELECT * FROM group_students WHERE id = ?'),
    group: db.prepare('SELECT id, name, status, capacity FROM groups WHERE id = ?'),
    student: db.prepare('SELECT id, full_name, status FROM students WHERE id = ?'),
    alreadyIn: db.prepare('SELECT 1 FROM group_students WHERE group_id = ? AND student_id = ? AND left_date IS NULL').pluck(),
    memberCount: db.prepare('SELECT COUNT(*) FROM group_students WHERE group_id = ? AND left_date IS NULL').pluck(),
    insert: db.prepare(`INSERT INTO group_students (group_id, student_id, joined_date, monthly_fee, discount_type, discount_value)
      VALUES (@groupId, @studentId, @joinedDate, @monthlyFee, @discountType, @discountValue)`),
    updateTerms: db.prepare(`UPDATE group_students SET monthly_fee = @monthlyFee, discount_type = @discountType,
      discount_value = @discountValue, updated_at = CURRENT_TIMESTAMP WHERE id = @id`),
    leave: db.prepare('UPDATE group_students SET left_date = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'),
    remove: db.prepare('DELETE FROM group_students WHERE id = ?'),
    attendanceCount: db.prepare(`SELECT COUNT(*) FROM attendance
      WHERE group_id = @groupId AND student_id = @studentId
        AND lesson_date >= @joinedDate AND (@leftDate IS NULL OR lesson_date <= @leftDate)`).pluck(),
    openForStudent: db.prepare('SELECT * FROM group_students WHERE student_id = ? AND left_date IS NULL'),
    openForGroup: db.prepare('SELECT * FROM group_students WHERE group_id = ? AND left_date IS NULL'),
  }

  const getOpen = (id) => {
    const enrollment = statements.get.get(id)
    if (!enrollment) throw notFound('Guruhga biriktirish topilmadi.')
    if (enrollment.left_date) throw conflict('O‘quvchi bu guruhdan allaqachon chiqqan.', { code: 'ENROLLMENT_CLOSED' })
    return enrollment
  }

  /** Closes an open enrollment; the leave date never precedes the join date. */
  const close = (enrollment, date) => {
    const leftDate = date < enrollment.joined_date ? enrollment.joined_date : date
    statements.leave.run(leftDate, enrollment.id)
    billing.dropChargesAfter(enrollment.id, leftDate.slice(0, 7))
  }

  return {
    enroll: db.transaction((input) => {
      const group = statements.group.get(input.groupId)
      if (!group) throw notFound('Guruh topilmadi.')
      if (group.status === 'finished') throw conflict('Tugagan guruhga o‘quvchi qo‘shib bo‘lmaydi.', { code: 'GROUP_FINISHED' })
      const student = statements.student.get(input.studentId)
      if (!student) throw notFound('O‘quvchi topilmadi.')
      if (student.status !== 'active') {
        throw conflict('Nofaol o‘quvchini guruhga qo‘shib bo‘lmaydi. Avval uni faollashtiring.', { code: 'STUDENT_INACTIVE' })
      }
      if (statements.alreadyIn.get(group.id, student.id)) {
        throw conflict(`${student.full_name} “${group.name}” guruhida allaqachon bor.`, { code: 'ALREADY_ENROLLED' })
      }
      if (group.capacity && statements.memberCount.get(group.id) >= group.capacity) {
        throw conflict(`“${group.name}” guruhi to‘lgan (sig‘imi: ${group.capacity} nafar).`, { code: 'GROUP_FULL' })
      }
      const id = Number(statements.insert.run(input).lastInsertRowid)
      // The joining month is charged in full, whatever the day.
      billing.syncEnrollment(id)
      return toEnrollment(statements.get.get(id))
    }),

    updateTerms: db.transaction((id, terms) => {
      getOpen(id)
      statements.updateTerms.run({ ...terms, id })
      billing.repriceFrom(id)
      return toEnrollment(statements.get.get(id))
    }),

    leave: db.transaction((id, leftDate) => {
      const enrollment = getOpen(id)
      if (leftDate < enrollment.joined_date) {
        throw new AppError(400, 'Chiqish sanasi guruhga qo‘shilgan sanadan oldin bo‘lmasin.', {
          code: 'VALIDATION_ERROR',
          fields: { leftDate: 'Chiqish sanasi guruhga qo‘shilgan sanadan oldin bo‘lmasin.' },
        })
      }
      close(enrollment, leftDate)
      // Another open group of the same course may now need those months.
      billing.syncStudent(enrollment.student_id)
      return toEnrollment(statements.get.get(id))
    }),

    /** For an enrollment entered by mistake: deletes it and the charges it created. */
    remove: db.transaction((id) => {
      const enrollment = statements.get.get(id)
      if (!enrollment) throw notFound('Guruhga biriktirish topilmadi.')
      const attendance = statements.attendanceCount.get({
        groupId: enrollment.group_id,
        studentId: enrollment.student_id,
        joinedDate: enrollment.joined_date,
        leftDate: enrollment.left_date,
      })
      if (attendance > 0) {
        throw conflict('Bu o‘quvchi uchun guruhda davomat yozilgan. Biriktirishni o‘chirib bo‘lmaydi — “Guruhdan chiqarish”dan foydalaning.', {
          code: 'HAS_ATTENDANCE',
        })
      }
      billing.dropEnrollmentCharges(id)
      statements.remove.run(id)
      billing.syncStudent(enrollment.student_id)
    }),

    /** When a student becomes inactive: leaves every group today. */
    closeAllForStudent: db.transaction((studentId) => {
      const open = statements.openForStudent.all(studentId)
      for (const enrollment of open) close(enrollment, clock.today())
      return open.length
    }),

    /** When a group is finished: every member leaves today. */
    closeAllForGroup: db.transaction((groupId) => {
      const open = statements.openForGroup.all(groupId)
      for (const enrollment of open) close(enrollment, clock.today())
      return open.length
    }),
  }
}
