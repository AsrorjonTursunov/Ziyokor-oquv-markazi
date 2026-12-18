import { balanceOf } from './sqlFragments.js'

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const money = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')

const addDays = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/**
 * Automatic notifications (TZ §16): one summary per month when the payment day is
 * near, and one when it has passed with debt left. The dedupe key makes every
 * check idempotent, so it can run hourly and after restarts.
 */
export function createReminderService({ db, clock, billing, settings, notifications }) {
  const statements = {
    // Students charged for the month who have not paid it in full yet.
    dueSoon: db.prepare(`SELECT COUNT(*) AS count, COALESCE(SUM(balance), 0) AS amount FROM (
        SELECT ${balanceOf('s.id')} AS balance FROM students s
        WHERE EXISTS (SELECT 1 FROM charges c WHERE c.student_id = s.id AND c.period = ? AND c.status = 'active')
      ) WHERE balance > 0`),
    debt: db.prepare(`SELECT COUNT(*) AS count, COALESCE(SUM(balance), 0) AS amount FROM (
        SELECT ${balanceOf('s.id')} AS balance FROM students s
      ) WHERE balance > 0`),
  }

  /** Runs the checks for today. Returns the notifications created (for tests and logs). */
  function run() {
    billing.ensureSynced()
    const today = clock.today()
    const period = clock.currentPeriod()
    const { dueDay, reminderDaysBefore } = settings.system()
    const dueDate = `${period}-${String(dueDay).padStart(2, '0')}`
    const dueLabel = `${dueDay}-${MONTHS[Number(period.slice(5)) - 1]}`
    const created = []

    if (reminderDaysBefore > 0 && today >= addDays(dueDate, -reminderDaysBefore) && today < dueDate) {
      const { count } = statements.dueSoon.get(period)
      if (
        count > 0 &&
        notifications.create({
          type: 'payment_due',
          title: 'To‘lov muddati yaqinlashmoqda',
          message: `${count} nafar o‘quvchi ${MONTHS[Number(period.slice(5)) - 1]} oyi uchun to‘lovni hali to‘liq qilmagan. Muddat: ${dueLabel}.`,
          link: '/admin/payments?tab=debtors',
          dedupeKey: `payment_due:${period}`,
        })
      ) {
        created.push('payment_due')
      }
    }

    if (today >= dueDate) {
      const { count, amount } = statements.debt.get()
      if (
        count > 0 &&
        notifications.create({
          type: 'debt',
          priority: 'high',
          title: 'Qarzdorlik',
          message: `To‘lov muddati (${dueLabel}) o‘tdi: ${count} nafar o‘quvchining qarzi bor, jami ${money(amount)} so‘m.`,
          link: '/admin/payments?tab=debtors',
          dedupeKey: `debt:${period}`,
        })
      ) {
        created.push('debt')
      }
    }
    return created
  }

  return { run }
}

/** Runs the reminder checks now and then every hour, in the server process only. */
export function startReminderSchedule({ reminders, log, intervalMs = 3_600_000 }) {
  const tick = () => {
    try {
      const created = reminders.run()
      if (created.length) log.info(`Avtomatik bildirishnoma: ${created.join(', ')}`)
    } catch (error) {
      log.error(`Eslatmalarni tekshirib bo‘lmadi: ${error.message}`)
    }
  }
  tick()
  const timer = setInterval(tick, intervalMs)
  timer.unref()
  return () => clearInterval(timer)
}
