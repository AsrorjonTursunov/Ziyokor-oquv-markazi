import { rateLimit } from 'express-rate-limit'

const respond = (error, code) => (req, res, next, options) => res.status(options.statusCode).json({ error, code })

const base = { standardHeaders: 'draft-8', legacyHeaders: false }

/**
 * In-memory limits are correct for this deployment: one Node process behind Nginx
 * (SQLite also expects a single writer). Counters reset on restart, which is acceptable.
 * Limiters are created per app instance so tests stay independent.
 */
export function createRateLimiters() {
  return {
    // Broad safety net for the whole API.
    api: rateLimit({
      ...base,
      windowMs: 60_000,
      limit: 300,
      handler: respond('Juda ko‘p so‘rov yuborildi. Birozdan so‘ng qayta urinib ko‘ring.', 'RATE_LIMITED'),
    }),
    // Public application form: same limit and message as stage 1.
    applications: rateLimit({
      ...base,
      windowMs: 10 * 60_000,
      limit: 10,
      handler: respond('10 daqiqadan so‘ng qayta yuboring.', 'RATE_LIMITED'),
    }),
    // Login attempts per IP address (TZ §19). Successful logins are not counted.
    loginByIp: rateLimit({
      ...base,
      windowMs: 15 * 60_000,
      limit: 5,
      skipSuccessfulRequests: true,
      handler: respond('Juda ko‘p noto‘g‘ri urinish. 15 daqiqadan so‘ng qayta urinib ko‘ring.', 'LOGIN_RATE_LIMITED'),
    }),
    // Actions that check the current password (profile, password change).
    passwordCheck: rateLimit({
      ...base,
      windowMs: 15 * 60_000,
      limit: 10,
      skipSuccessfulRequests: true,
      handler: respond('Juda ko‘p noto‘g‘ri urinish. 15 daqiqadan so‘ng qayta urinib ko‘ring.', 'RATE_LIMITED'),
    }),
    // Brake on distributed guessing against one account from many addresses.
    loginByUsername: rateLimit({
      ...base,
      windowMs: 60 * 60_000,
      limit: 20,
      skipSuccessfulRequests: true,
      keyGenerator: (req) => `user:${String(req.body?.username ?? '').trim().toLowerCase().slice(0, 64)}`,
      handler: respond('Bu login uchun juda ko‘p noto‘g‘ri urinish. Keyinroq qayta urinib ko‘ring.', 'LOGIN_RATE_LIMITED'),
    }),
  }
}
