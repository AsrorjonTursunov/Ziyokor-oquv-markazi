// SQL pieces shared by several services.

/** Balance of one student: active charges − completed payments. Positive = debt. */
export const balanceOf = (studentId) => `(
  (SELECT COALESCE(SUM(ch.amount), 0) FROM charges ch WHERE ch.student_id = ${studentId} AND ch.status = 'active')
  - (SELECT COALESCE(SUM(pm.amount), 0) FROM payments pm WHERE pm.student_id = ${studentId} AND pm.status = 'completed'))`

/** Monthly amount after discount, for a group_students row aliased `gs`. */
export const monthlyAmountSql = `gs.monthly_fee - CASE gs.discount_type
  WHEN 'percent' THEN (gs.monthly_fee * gs.discount_value + 50) / 100
  WHEN 'amount' THEN min(gs.discount_value, gs.monthly_fee)
  ELSE 0 END`

export const lessonDays = (value) => value.split(',').map(Number)
