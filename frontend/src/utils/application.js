// Shared by the website's application forms (the hero card and the main form). The rules
// match the API (backend/validators/applications.js), so most mistakes are caught before sending.

export const PHONE_PREFIX = '+998 '

/** Keeps the phone as "+998 90 123 45 67" while typing. */
export function formatPhoneInput(value) {
  let digits = value.replace(/\D/g, '')
  if (!digits.startsWith('998')) digits = `998${digits}`
  digits = digits.slice(0, 12)
  const parts = [digits.slice(3, 5), digits.slice(5, 8), digits.slice(8, 10), digits.slice(10, 12)].filter(Boolean)
  return `+998 ${parts.join(' ')}`.trimEnd() + (parts.length ? '' : ' ')
}

/** The phone as the API stores it: "+998901234567". */
export const apiPhone = (value) => `+${value.replace(/\D/g, '')}`

export function nameError(value) {
  const name = value.trim()
  if (name.length < 3) return 'Ism familiyani to‘liq kiriting (kamida 3 ta harf).'
  if (name.length > 80) return 'Ism familiya 80 belgidan oshmasin.'
  return undefined
}

export function phoneError(value) {
  return value.replace(/\D/g, '').length === 12 ? undefined : 'Telefon raqamini to‘liq kiriting: +998 90 123 45 67.'
}

/** The message to show when sending failed: the server's reason, or what to try. */
export function sendErrorMessage(err) {
  const reason = err.response?.data?.error
  if (reason) return reason
  return err.response ? 'Yuborilmadi. Qayta urinib ko‘ring.' : 'Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring.'
}

/** Field errors the server sent back (e.g. { phone: '…' }). */
export const serverFieldErrors = (err) => err.response?.data?.fields ?? {}
