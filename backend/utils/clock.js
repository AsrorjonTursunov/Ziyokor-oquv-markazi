// Business dates in the centre's time zone.
// Timestamps are stored in UTC, but "today", "this month" and lesson weekdays must
// follow local time: between 00:00 and 05:00 in Tashkent it is still yesterday in UTC.

export function createClock(timeZone, now = () => new Date()) {
  const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
  const stampFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  })

  /** 'YYYY-MM-DD' in the centre's time zone. */
  const today = (at = now()) => dateFormat.format(at)

  return {
    timeZone,
    today,
    /** Local 'DD.MM.YYYY HH:MM', for printed documents. */
    dateTime: (at = now()) => {
      const p = Object.fromEntries(stampFormat.formatToParts(at).map((x) => [x.type, x.value]))
      return `${p.day}.${p.month}.${p.year} ${p.hour}:${p.minute}`
    },
    /** Billing month 'YYYY-MM'. */
    currentPeriod: (at = now()) => today(at).slice(0, 7),
    /** ISO weekday of the local date: 1 = Monday ... 7 = Sunday. */
    isoWeekday: (at = now()) => {
      const day = new Date(`${today(at)}T00:00:00Z`).getUTCDay()
      return day === 0 ? 7 : day
    },
  }
}

/** '2026-12' → '2027-01' */
export function nextPeriod(period) {
  const [year, month] = period.split('-').map(Number)
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`
}

/** '2026-01' → '2025-12' */
export function previousPeriod(period) {
  const [year, month] = period.split('-').map(Number)
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`
}

/** First and last calendar day of a 'YYYY-MM' period, as 'YYYY-MM-DD' strings. */
export function periodBounds(period) {
  const [year, month] = period.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return { from: `${period}-01`, to: `${period}-${String(lastDay).padStart(2, '0')}` }
}

/** Every 'YYYY-MM' from the month of `from` to the month of `to` (dates 'YYYY-MM-DD'). */
export function monthsBetween(from, to) {
  const months = []
  for (let p = from.slice(0, 7); p <= to.slice(0, 7); p = nextPeriod(p)) months.push(p)
  return months
}

/** Every 'YYYY-MM-DD' from `from` to `to`, inclusive. */
export function daysBetween(from, to) {
  const out = []
  for (let t = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`); t <= end; t += 86_400_000) {
    out.push(new Date(t).toISOString().slice(0, 10))
  }
  return out
}

/** 'YYYY-MM' moved by `count` months (negative = back). */
export function shiftPeriod(period, count) {
  const [year, month] = period.split('-').map(Number)
  const index = year * 12 + (month - 1) + count
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}
