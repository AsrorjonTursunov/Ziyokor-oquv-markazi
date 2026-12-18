import { AppError, conflict, notFound } from '../utils/AppError.js'
import { jsonList, phoneMatches, searchParams } from '../utils/sql.js'
import { periodBounds } from '../utils/clock.js'
import { pageResult, pageWindow } from '../utils/pagination.js'
import { balanceOf, monthlyAmountSql } from './sqlFragments.js'

const toPayment = (r) => ({
  id: r.id,
  studentId: r.student_id,
  studentName: r.student_name,
  studentPhone: r.student_phone,
  amount: r.amount,
  paidDate: r.paid_date,
  method: r.method,
  note: r.note,
  status: r.status,
  cancelledAt: r.cancelled_at,
  cancelReason: r.cancel_reason,
  createdAt: r.created_at,
})

const SELECT = `SELECT p.*, s.full_name AS student_name, s.phone AS student_phone
  FROM payments p JOIN students s ON s.id = p.student_id`

const FILTER = `WHERE (@q = '' OR s.full_name LIKE @like ESCAPE '\\' OR ${phoneMatches('s.phone')})
  AND (@from IS NULL OR p.paid_date >= @from)
  AND (@to IS NULL OR p.paid_date <= @to)
  AND (@method IS NULL OR p.method = @method)
  AND (@status IS NULL OR p.status = @status)
  AND (@studentId IS NULL OR p.student_id = @studentId)`

// Per-student balance for every student who has charges or payments.
const BALANCES = `
  WITH charged AS (SELECT student_id, SUM(amount) AS total FROM charges WHERE status = 'active' GROUP BY student_id),
  paid AS (SELECT student_id, SUM(amount) AS total, MAX(paid_date) AS last_paid FROM payments WHERE status = 'completed' GROUP BY student_id),
  balances AS (
    SELECT c.student_id, c.total - COALESCE(p.total, 0) AS balance, p.last_paid
    FROM charged c LEFT JOIN paid p ON p.student_id = c.student_id
  )`

const DEBTOR_FILTER = `WHERE b.balance > 0 AND (@q = '' OR s.full_name LIKE @like ESCAPE '\\' OR ${phoneMatches('s.phone')})`

/** Payments and debt (TZ §12). Payments are cancelled, never deleted. */
export function createPaymentService({ db, clock, billing }) {
  const statements = {
    byKey: db.prepare('SELECT * FROM payments WHERE idempotency_key = ?'),
    student: db.prepare('SELECT id, full_name FROM students WHERE id = ?'),
    insert: db.prepare(`INSERT INTO payments (student_id, amount, paid_date, method, note, idempotency_key, created_by)
      VALUES (@studentId, @amount, @paidDate, @method, @note, @idempotencyKey, @createdBy)`),
    get: db.prepare(`${SELECT} WHERE p.id = ?`),
    balanceOf: db.prepare(`SELECT ${balanceOf('@id')}`).pluck(),
    list: db.prepare(`${SELECT} ${FILTER} ORDER BY p.paid_date DESC, p.id DESC LIMIT @limit OFFSET @offset`),
    count: db.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN p.status = 'completed' THEN p.amount END), 0) AS amount
      FROM payments p JOIN students s ON s.id = p.student_id ${FILTER}`),
    cancel: db.prepare(`UPDATE payments SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP, cancel_reason = ?
      WHERE id = ? AND status = 'completed'`),
    revenue: db.prepare(`SELECT COALESCE(SUM(amount), 0) AS amount, COUNT(*) AS count FROM payments
      WHERE status = 'completed' AND paid_date BETWEEN ? AND ?`),
    byMethod: db.prepare(`SELECT method, SUM(amount) AS amount, COUNT(*) AS count FROM payments
      WHERE status = 'completed' AND paid_date BETWEEN ? AND ? GROUP BY method ORDER BY amount DESC`),
    daily: db.prepare(`SELECT paid_date, SUM(amount) AS amount, COUNT(*) AS count FROM payments
      WHERE status = 'completed' AND paid_date BETWEEN ? AND ? GROUP BY paid_date ORDER BY paid_date`),
    debt: db.prepare(`${BALANCES} SELECT COALESCE(SUM(balance), 0) AS amount, COUNT(*) AS count FROM balances WHERE balance > 0`),
    debtors: (order) =>
      db.prepare(`${BALANCES}
        SELECT s.id, s.full_name, s.phone, s.status, b.balance, b.last_paid,
          (SELECT COALESCE(SUM(${monthlyAmountSql}), 0) FROM group_students gs WHERE gs.student_id = s.id AND gs.left_date IS NULL) AS monthly,
          (SELECT json_group_array(json_object('id', g.id, 'name', g.name)) FROM group_students gs JOIN groups g ON g.id = gs.group_id
            WHERE gs.student_id = s.id AND gs.left_date IS NULL) AS groups_json
        FROM balances b JOIN students s ON s.id = b.student_id
        ${DEBTOR_FILTER} ORDER BY ${order} LIMIT @limit OFFSET @offset`),
    debtorCount: db.prepare(`${BALANCES} SELECT COUNT(*) FROM balances b JOIN students s ON s.id = b.student_id ${DEBTOR_FILTER}`).pluck(),
  }
  const debtorStatements = {
    debt: statements.debtors('b.balance DESC, s.full_name COLLATE NOCASE'),
    name: statements.debtors('s.full_name COLLATE NOCASE'),
  }

  const balance = (studentId) => statements.balanceOf.get({ id: studentId })

  function get(id) {
    const row = statements.get.get(id)
    if (!row) throw notFound('To‘lov topilmadi.')
    return toPayment(row)
  }

  const samePayment = (row, input) =>
    row.student_id === input.studentId && row.amount === input.amount && row.paid_date === input.paidDate && row.method === input.method

  return {
    get,

    /**
     * Records a payment. Sending the same idempotency key again (double click,
     * network retry) returns the first payment instead of recording it twice.
     */
    create: db.transaction((input, adminId = null) => {
      const existing = statements.byKey.get(input.idempotencyKey)
      if (existing) {
        if (!samePayment(existing, input)) {
          throw conflict('Bu to‘lov formasi allaqachon boshqa to‘lov uchun ishlatilgan. Formani qayta oching.', { code: 'IDEMPOTENCY_MISMATCH' })
        }
        return { payment: get(existing.id), duplicate: true, balance: balance(existing.student_id) }
      }
      if (!statements.student.get(input.studentId)) throw notFound('O‘quvchi topilmadi.')
      if (input.paidDate > clock.today()) {
        throw new AppError(400, 'To‘lov sanasi kelajakda bo‘lmasin.', { code: 'VALIDATION_ERROR', fields: { paidDate: 'To‘lov sanasi kelajakda bo‘lmasin.' } })
      }
      billing.ensureSynced()
      const id = Number(statements.insert.run({ ...input, createdBy: adminId }).lastInsertRowid)
      return { payment: get(id), duplicate: false, balance: balance(input.studentId) }
    }),

    list(query) {
      const params = {
        ...searchParams(query.q),
        from: query.from ?? null,
        to: query.to ?? null,
        method: query.method ?? null,
        status: query.status ?? null,
        studentId: query.studentId ?? null,
      }
      const items = statements.list.all({ ...params, ...pageWindow(query) }).map(toPayment)
      const { total, amount } = statements.count.get(params)
      return { ...pageResult(items, total, query), totalAmount: amount }
    },

    /** Cancels a completed payment; the debt is recalculated automatically. */
    cancel: db.transaction((id, reason) => {
      const payment = get(id)
      if (payment.status !== 'completed') throw conflict('Bu to‘lov allaqachon bekor qilingan.', { code: 'ALREADY_CANCELLED' })
      statements.cancel.run(reason, id)
      return { payment: get(id), balance: balance(payment.studentId) }
    }),

    /** Daily and monthly revenue (TZ §12), payment methods and total debt. */
    summary() {
      billing.ensureSynced()
      const today = clock.today()
      const period = clock.currentPeriod()
      const { from, to } = periodBounds(period)
      const debt = statements.debt.get()
      return {
        date: today,
        period,
        today: statements.revenue.get(today, today),
        month: statements.revenue.get(from, to),
        byMethod: statements.byMethod.all(from, to),
        daily: statements.daily.all(from, to).map((d) => ({ date: d.paid_date, amount: d.amount, count: d.count })),
        debt: { amount: debt.amount, debtors: debt.count },
      }
    },

    debtors(query) {
      billing.ensureSynced()
      const params = searchParams(query.q)
      const items = debtorStatements[query.sort].all({ ...params, ...pageWindow(query) }).map((d) => ({
        id: d.id,
        fullName: d.full_name,
        phone: d.phone,
        status: d.status,
        balance: d.balance,
        monthly: d.monthly,
        lastPaidDate: d.last_paid,
        groups: jsonList(d.groups_json),
      }))
      return pageResult(items, statements.debtorCount.get(params), query)
    },
  }
}
