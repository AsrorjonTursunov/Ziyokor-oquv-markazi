import { unauthorized } from '../utils/AppError.js'

/**
 * Protects admin routes (TZ §19). A session is accepted only if:
 *  - it belongs to an existing admin,
 *  - it was issued after the admin's last password change (session_version),
 *  - it is younger than SESSION_MAX_DAYS, even if it was used continuously.
 */
export function requireAuth({ authService, config }) {
  const maxAgeMs = config.sessionMaxDays * 86_400_000

  const reject = (req, next, code, message) => {
    req.session.destroy(() => next(unauthorized(message, { code })))
  }

  return (req, res, next) => {
    const s = req.session
    if (!s?.adminId) return next(unauthorized())
    if (!s.createdAt || Date.now() - s.createdAt > maxAgeMs) {
      return reject(req, next, 'SESSION_EXPIRED', 'Sessiya muddati tugadi. Qayta kiring.')
    }
    const admin = authService.findSessionAdmin(s.adminId)
    if (!admin || admin.session_version !== s.sessionVersion) {
      return reject(req, next, 'SESSION_REVOKED', 'Sessiya bekor qilingan. Qayta kiring.')
    }
    req.admin = admin
    next()
  }
}
