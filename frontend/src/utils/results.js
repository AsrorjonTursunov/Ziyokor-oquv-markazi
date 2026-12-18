/** 6.5 → "6,5"; 58 → "58"; empty → "—" (Uzbek decimal comma). */
export function formatScore(value) {
  if (value === null || value === undefined) return '—'
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',')
}
