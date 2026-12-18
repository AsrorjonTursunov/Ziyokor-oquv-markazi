import { todayIso } from '../../../utils/format.js'

export const EMPTY_ENROLLMENT = { courseId: '', groupId: '', joinedDate: '', monthlyFee: '', discountType: 'none', discountValue: '' }

/** A group can take students unless it is finished or full. */
export const isOpenGroup = (g) => g.status !== 'finished' && !(g.capacity && g.studentCount >= g.capacity)

/** The joining date suggested for a group: today, or its start date if it starts later. */
export const suggestedJoinDate = (group) => {
  const today = todayIso()
  return group?.startDate && group.startDate > today ? group.startDate : today
}

/** JSON body for the enrollment terms (empty inputs become values the API reports as invalid). */
export const termsBody = (v) => ({
  monthlyFee: v.monthlyFee === '' ? null : v.monthlyFee,
  discountType: v.discountType,
  discountValue: v.discountType === 'none' ? 0 : v.discountValue === '' ? 0 : v.discountValue,
})
