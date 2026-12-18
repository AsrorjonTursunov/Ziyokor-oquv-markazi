// Date range presets for the reports page, in the centre's time zone.
import { TIME_ZONE } from './format.js'

const pad = (n) => String(n).padStart(2, '0')
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate()
/** First and last day of the month `offset` months from (y, m). */
const month = (y, m, offset = 0) => {
  const i = y * 12 + (m - 1) + offset
  const yy = Math.floor(i / 12)
  const mm = (i % 12) + 1
  return { from: `${yy}-${pad(mm)}-01`, to: `${yy}-${pad(mm)}-${pad(lastDay(yy, mm))}` }
}

export function todayLocal(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** [{ value, label, from, to }] — `days` is the length, to hide presets too long for daily revenue. */
export function rangePresets(today = todayLocal()) {
  const y = Number(today.slice(0, 4))
  const m = Number(today.slice(5, 7))
  const list = [
    { value: 'this-month', label: 'Bu oy', ...month(y, m) },
    { value: 'last-month', label: 'O‘tgan oy', ...month(y, m, -1) },
    { value: 'last-3-months', label: 'Oxirgi 3 oy', from: month(y, m, -2).from, to: month(y, m).to },
    { value: 'last-12-months', label: 'Oxirgi 12 oy', from: month(y, m, -11).from, to: month(y, m).to },
    { value: 'this-year', label: 'Bu yil', from: `${y}-01-01`, to: `${y}-12-31` },
    { value: 'last-year', label: 'O‘tgan yil', from: `${y - 1}-01-01`, to: `${y - 1}-12-31` },
  ]
  return list.map((p) => ({ ...p, days: (Date.parse(p.to) - Date.parse(p.from)) / 86_400_000 + 1 }))
}
