// Number and date formatting for charts and reports (Uzbek).
import { formatMoney, formatNumber, formatPeriod } from './format.js'

const SHORT_MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']

/** Chart colours, validated for contrast and colour blindness on the white card surface. */
export const CHART_COLORS = {
  green: '#1A7F55',
  gold: '#D49A26',
  red: '#C0402F',
  grid: '#E6DFD1',
  axis: '#D2C8B4',
  text: '#5C6059',
  hover: '#F0F5F1',
}

/** Axis ticks: 6 100 000 → "6,1 mln", 500 000 → "500 ming". */
export function compactMoney(value) {
  const n = Number(value) || 0
  const abs = Math.abs(n)
  const fmt = (x) => String(Math.round(x * 10) / 10).replace('.', ',')
  if (abs >= 1e9) return `${fmt(n / 1e9)} mlrd`
  if (abs >= 1e6) return `${fmt(n / 1e6)} mln`
  if (abs >= 1e3) return `${fmt(n / 1e3)} ming`
  return String(n)
}

/** 0.875 → "87,5%"; null → "—". */
export function formatRate(rate) {
  if (rate === null || rate === undefined) return '—'
  return `${String(Math.round(rate * 1000) / 10).replace('.', ',')}%`
}

/** '2026-12' → "Dek"; '2026-12-05' → "5"; '2026' → "2026". */
export function shortPeriod(key) {
  if (key.length === 7) return SHORT_MONTHS[Number(key.slice(5, 7)) - 1]
  if (key.length === 10) return String(Number(key.slice(8, 10)))
  return key
}

/** '2026-12' → "Dekabr 2026"; '2026-12-05' → "05.12.2026"; '2026' → "2026 yil". */
export function longPeriod(key) {
  if (key.length === 7) return formatPeriod(key)
  if (key.length === 10) return `${key.slice(8, 10)}.${key.slice(5, 7)}.${key.slice(0, 4)}`
  return `${key} yil`
}

export { formatMoney, formatNumber }
