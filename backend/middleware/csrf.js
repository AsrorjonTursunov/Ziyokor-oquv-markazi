import { AppError } from '../utils/AppError.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function originOf(value) {
  try {
    return new URL(value).origin
  } catch {
    return 'invalid'
  }
}

/**
 * Cross-site request forgery protection, layered on top of SameSite=Strict cookies:
 *  1. State-changing requests with a body must be JSON. HTML forms on other sites
 *     cannot send JSON without a CORS preflight, which this API never grants.
 *  2. If the browser reports where the request came from (Origin, or Referer as a
 *     fallback), it must be this site or an origin listed in APP_ORIGIN.
 * Non-browser clients (curl, scripts) send neither header and are not affected.
 */
export function csrfProtection({ allowedOrigins = [] } = {}) {
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next()

    const hasBody = Number(req.headers['content-length']) > 0 || req.headers['transfer-encoding'] !== undefined
    if (hasBody && !req.is('application/json')) {
      return next(new AppError(415, 'So‘rov JSON formatida yuborilishi kerak.', { code: 'UNSUPPORTED_MEDIA_TYPE' }))
    }

    const header = req.get('origin') ?? req.get('referer')
    if (header !== undefined) {
      const source = header === 'null' ? 'null' : originOf(header)
      const self = `${req.protocol}://${req.get('host')}`
      if (source !== self && !allowedOrigins.includes(source)) {
        return next(new AppError(403, 'So‘rov rad etildi.', { code: 'CSRF_REJECTED' }))
      }
    }
    next()
  }
}
