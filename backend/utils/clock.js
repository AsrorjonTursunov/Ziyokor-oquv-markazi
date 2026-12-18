// Business dates in the centre's time zone.
// Timestamps are stored in UTC, but "today", "this month" and lesson weekdays must
// follow local time: between 00:00 and 05:00 in Tashkent it is still yesterday in UTC.

export function createClock(timeZone, now = () => new Date()) {
  const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })

  /** 'YYYY-MM-DD' in the centre's time zone. */
  const today = (at = now()) => dateFormat.format(at)

  return {
    timeZone,
    today,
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
