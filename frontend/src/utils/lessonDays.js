// Calendar helpers for 'YYYY-MM-DD' dates and a group's lesson days (ISO weekdays,
// 1 = Monday). Dates are handled in UTC so the browser's time zone never shifts them.

const toDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
const toIso = (date) => date.toISOString().slice(0, 10)

export const isoWeekday = (iso) => toDate(iso).getUTCDay() || 7

export function addDays(iso, days) {
  const date = toDate(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return toIso(date)
}

/** The nearest lesson day before (step −1) or after (step 1) `iso`; any day if none are set. */
export function shiftLessonDay(iso, lessonDays, step) {
  let next = addDays(iso, step)
  if (!lessonDays?.length) return next
  for (let i = 0; i < 7 && !lessonDays.includes(isoWeekday(next)); i += 1) next = addDays(next, step)
  return next
}

/** `today` if it is a lesson day, otherwise the most recent lesson day before it. */
export function latestLessonDay(today, lessonDays) {
  if (!lessonDays?.length || lessonDays.includes(isoWeekday(today))) return today
  return shiftLessonDay(today, lessonDays, -1)
}
