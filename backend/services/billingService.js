import { nextPeriod } from '../utils/clock.js'

// Monthly charges (TZ §12, business rules approved by the centre):
//  - every enrollment has a fixed monthly fee and an optional individual discount;
//  - the month a student joins is charged in full, whatever the day;
//  - after that, one charge per month while the enrollment is open, the student is
//    active and the group is active (a paused group is not charged for new months);
//  - one charge per student, course and month, so moving between two groups of one
//    course in the same month never charges twice.
// Debt = active charges − completed payments; partial payments simply reduce it.

/** Discount in so‘m for a monthly fee. Must match DISCOUNT_SQL. */
export function discountAmount(monthlyFee, discountType, discountValue) {
  if (discountType === 'percent') return Math.floor((monthlyFee * discountValue + 50) / 100)
  if (discountType === 'amount') return Math.min(discountValue, monthlyFee)
  return 0
}

const DISCOUNT_SQL = `CASE gs.discount_type
    WHEN 'percent' THEN (gs.monthly_fee * gs.discount_value + 50) / 100
    WHEN 'amount' THEN min(gs.discount_value, gs.monthly_fee)
    ELSE 0 END`

const CURSOR_KEY = 'billing.synced_period'
const THROTTLE_MS = 60_000

export function createBillingService({ db, clock }) {
  const statements = {
    // Creates the missing charges for every month in [@from, @to].
    charge: db.prepare(`
      WITH RECURSIVE months(period) AS (
        SELECT @from
        UNION ALL
        SELECT strftime('%Y-%m', period || '-01', '+1 month') FROM months WHERE period < @to
      )
      INSERT INTO charges (student_id, enrollment_id, course_id, group_id, period, base_amount, discount_amount, amount)
      SELECT gs.student_id, gs.id, g.course_id, g.id, m.period,
             gs.monthly_fee, ${DISCOUNT_SQL}, gs.monthly_fee - ${DISCOUNT_SQL}
      FROM months m
      JOIN group_students gs
        ON substr(gs.joined_date, 1, 7) <= m.period
       AND (gs.left_date IS NULL OR substr(gs.left_date, 1, 7) >= m.period)
      JOIN groups g ON g.id = gs.group_id
      JOIN students s ON s.id = gs.student_id
      WHERE g.status = 'active' AND s.status = 'active'
        AND (@enrollmentId IS NULL OR gs.id = @enrollmentId)
      ORDER BY m.period, gs.joined_date, gs.id
      ON CONFLICT (student_id, course_id, period) DO NOTHING`),
    enrollment: db.prepare('SELECT id, student_id, joined_date FROM group_students WHERE id = ?'),
    studentEnrollments: db.prepare('SELECT id FROM group_students WHERE student_id = ? AND left_date IS NULL').pluck(),
    // A changed fee or discount applies from the current month on; past months keep their history.
    reprice: db.prepare(`
      UPDATE charges
      SET base_amount = gs.monthly_fee, discount_amount = ${DISCOUNT_SQL}, amount = gs.monthly_fee - ${DISCOUNT_SQL}
      FROM group_students gs
      WHERE gs.id = charges.enrollment_id AND charges.enrollment_id = @id
        AND charges.period >= @period AND charges.status = 'active'`),
    // Automatic charges for months after the student left (e.g. a leave recorded late).
    dropAfter: db.prepare("DELETE FROM charges WHERE enrollment_id = ? AND period > ? AND status = 'active'"),
    dropEnrollment: db.prepare('DELETE FROM charges WHERE enrollment_id = ?'),
    getState: db.prepare('SELECT value FROM app_state WHERE key = ?').pluck(),
    setState: db.prepare(`INSERT INTO app_state (key, value) VALUES (?, ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`),
  }

  const run = (from, to, enrollmentId = null) => {
    if (from > to) return 0
    return statements.charge.run({ from, to, enrollmentId }).changes
  }

  /** Charges one enrollment from the month it started up to the current month. */
  function syncEnrollment(enrollmentId) {
    const enrollment = statements.enrollment.get(enrollmentId)
    if (!enrollment) return 0
    return run(enrollment.joined_date.slice(0, 7), clock.currentPeriod(), enrollmentId)
  }

  /** Re-checks every open enrollment of a student (after a leave, a removal, a reactivation). */
  function syncStudent(studentId) {
    let created = 0
    for (const enrollmentId of statements.studentEnrollments.all(studentId)) created += syncEnrollment(enrollmentId)
    return created
  }

  /**
   * Creates the charges of every month since the last run, including the current
   * month. Cheap and idempotent; throttled because it runs before financial reads.
   */
  let lastRun = { at: 0, period: '' }
  const syncAll = db.transaction(() => {
    const current = clock.currentPeriod()
    const cursor = statements.getState.get(CURSOR_KEY)
    const from = cursor && cursor < current ? nextPeriod(cursor) : current
    const created = run(from, current)
    statements.setState.run(CURSOR_KEY, current)
    return created
  })

  function ensureSynced({ force = false } = {}) {
    const period = clock.currentPeriod()
    const now = Date.now()
    if (!force && lastRun.period === period && now - lastRun.at < THROTTLE_MS) return 0
    const created = syncAll()
    lastRun = { at: now, period }
    return created
  }

  return {
    syncEnrollment,
    syncStudent,
    ensureSynced,
    repriceFrom: (enrollmentId, period = clock.currentPeriod()) => statements.reprice.run({ id: enrollmentId, period }).changes,
    dropChargesAfter: (enrollmentId, period) => statements.dropAfter.run(enrollmentId, period).changes,
    dropEnrollmentCharges: (enrollmentId) => statements.dropEnrollment.run(enrollmentId).changes,
  }
}
