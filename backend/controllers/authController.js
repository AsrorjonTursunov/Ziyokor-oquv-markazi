import { promisify } from 'node:util'
import { toPublicAdmin } from '../services/authService.js'
import { sessionCookieOptions } from '../middleware/session.js'
import { unauthorized } from '../utils/AppError.js'

export function createAuthController({ auth, config, log }) {
  const cookieOptions = sessionCookieOptions(config)

  return {
    async login(req, res) {
      const { username, password } = req.valid.body
      const admin = await auth.verifyCredentials(username, password)
      if (!admin) {
        // The IP is logged for intrusion detection (e.g. fail2ban). The submitted
        // username is not: people sometimes type their password into that field.
        log.warn('Login failed', { ip: req.ip })
        throw unauthorized('Login yoki parol noto‘g‘ri.', { code: 'INVALID_CREDENTIALS' })
      }

      // A fresh session id on login prevents session fixation.
      await promisify(req.session.regenerate).call(req.session)
      req.session.adminId = admin.id
      req.session.sessionVersion = admin.session_version
      req.session.createdAt = Date.now()
      await promisify(req.session.save).call(req.session)

      log.info('Login succeeded', { adminId: admin.id, ip: req.ip })
      res.json({ admin: toPublicAdmin(admin) })
    },

    async logout(req, res) {
      if (req.session) await promisify(req.session.destroy).call(req.session)
      res.clearCookie(config.cookieName, cookieOptions)
      res.status(204).end()
    },

    me(req, res) {
      res.json({ admin: toPublicAdmin(req.admin) })
    },
  }
}
