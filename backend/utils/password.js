import bcrypt from 'bcrypt'

export const PASSWORD_MIN_LENGTH = 10
// bcrypt only uses the first 72 bytes; longer passwords would be silently truncated.
export const PASSWORD_MAX_BYTES = 72

// Passwords that appear at the top of every leaked-password list, plus local variants.
const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', 'qwerty123', 'qwertyuiop', '1234567890', '0123456789',
  '1q2w3e4r5t', '1qaz2wsx3edc', 'iloveyou12', 'admin12345', 'administrator', 'ziyokor123',
  'ziyokor2026', 'ziyokoradmin', 'parol12345', 'parolparol', 'uzbekistan', 'toshkent123',
])

/**
 * Checks a new admin password. Follows current NIST guidance: length and
 * a block list instead of forced symbol rules. Returns an error message or null.
 */
export function checkPasswordStrength(password, { username } = {}) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) {
    return `Parol kamida ${PASSWORD_MIN_LENGTH} belgidan iborat bo‘lishi kerak.`
  }
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    return `Parol ${PASSWORD_MAX_BYTES} baytdan oshmasligi kerak.`
  }
  const lower = password.toLowerCase()
  if (username && lower.includes(String(username).toLowerCase())) {
    return 'Parolda login bo‘lmasligi kerak.'
  }
  if (COMMON_PASSWORDS.has(lower) || new Set(password).size < 5) {
    return 'Bu parol juda oddiy. Kuchliroq parol tanlang.'
  }
  return null
}

export const hashPassword = (password, rounds) => bcrypt.hash(password, rounds)
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash)
export const hashRounds = (hash) => bcrypt.getRounds(hash)
