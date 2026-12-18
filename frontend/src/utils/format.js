// Display formatting in Uzbek. Timestamps from the API are UTC ('YYYY-MM-DD HH:MM:SS');
// they are shown in the centre's time zone. Business dates ('YYYY-MM-DD') are shown as is.
export const TIME_ZONE = 'Asia/Tashkent'

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const WEEKDAYS = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba']

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/** 1250000 → "1 250 000 so‘m" (non-breaking spaces, so the amount never wraps). */
export function formatMoney(amount, { currency = true } = {}) {
  const n = Math.round(Number(amount) || 0)
  const grouped = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0')
  return `${n < 0 ? '−' : ''}${grouped}${currency ? '\u00A0so‘m' : ''}`
}

export const formatNumber = (n) => formatMoney(n, { currency: false })

/** '2026-12-18' → "18-dekabr, 2026" */
export function formatDate(isoDate, { withYear = true } = {}) {
  if (!isoDate) return '—'
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  return `${d}-${MONTHS[m - 1]}${withYear ? `, ${y}` : ''}`
}

/** '2026-12-18' → "Payshanba, 18-dekabr 2026" */
export function formatLongDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number)
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${capitalize(weekday)}, ${d}-${MONTHS[m - 1]} ${y}`
}

const parseUtc = (timestamp) => new Date(`${timestamp.replace(' ', 'T')}Z`)

const localParts = (date) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  return Object.fromEntries(parts.map((p) => [p.type, p.value]))
}

/** UTC timestamp → "18-dekabr, 14:05" in Tashkent time. */
export function formatDateTime(timestamp) {
  if (!timestamp) return '—'
  const p = localParts(parseUtc(timestamp))
  return `${Number(p.day)}-${MONTHS[Number(p.month) - 1]}, ${p.hour}:${p.minute}`
}

/** UTC timestamp → "5 daqiqa oldin", "kecha 14:05", ... */
export function formatRelative(timestamp, now = new Date()) {
  if (!timestamp) return ''
  const date = parseUtc(timestamp)
  const seconds = Math.round((now - date) / 1000)
  if (seconds < 60) return 'hozirgina'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} daqiqa oldin`
  const p = localParts(date)
  const today = localParts(now)
  const sameDay = p.year === today.year && p.month === today.month && p.day === today.day
  if (sameDay) return `${Math.floor(seconds / 3600)} soat oldin`
  const yesterday = localParts(new Date(now.getTime() - 86_400_000))
  if (p.year === yesterday.year && p.month === yesterday.month && p.day === yesterday.day) return `kecha, ${p.hour}:${p.minute}`
  return formatDateTime(timestamp)
}

/** "Ali Valiyev" → "AV" */
export function initials(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase()
}

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

/** Today in the centre's time zone, 'YYYY-MM-DD' (default value for date fields). */
export const todayIso = () => dayFormat.format(new Date())

const SHORT_DAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']

/** [1, 3, 5], '14:00', '15:30' → "Du, Ch, Ju · 14:00–15:30" */
export function formatSchedule(lessonDays = [], startTime, endTime) {
  const days = lessonDays.map((d) => SHORT_DAYS[d - 1]).join(', ')
  return startTime ? `${days} · ${startTime}–${endTime}` : days
}

/** '2026-12' → "Dekabr 2026" */
export function formatPeriod(period) {
  if (!period) return '—'
  const [y, m] = period.split('-').map(Number)
  return `${capitalize(MONTHS[m - 1])} ${y}`
}

/** Discount as text: "10%" or "50 000 so‘m"; '' when there is none. */
export function formatDiscount(type, value) {
  if (type === 'percent') return `${value}%`
  if (type === 'amount') return formatMoney(value)
  return ''
}

/** Monthly amount after discount; mirrors the backend rule. */
export function discountedFee(fee, type, value) {
  const amount = Number(fee) || 0
  const v = Number(value) || 0
  if (type === 'percent') return amount - Math.floor((amount * Math.min(v, 100) + 50) / 100)
  if (type === 'amount') return amount - Math.min(v, amount)
  return amount
}
