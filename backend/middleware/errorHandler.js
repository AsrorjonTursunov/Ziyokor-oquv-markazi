import { AppError } from '../utils/AppError.js'

// Kept from stage 1: the generic message for unexpected failures.
const GENERIC_MESSAGE = 'So‘rovni bajarib bo‘lmadi.'

export function notFoundApi(req, res, next) {
  next(new AppError(404, 'So‘ralgan manzil topilmadi.', { code: 'NOT_FOUND' }))
}

function fromSqlite(err) {
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || err.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
    return new AppError(409, 'Bunday ma’lumot allaqachon mavjud.', { code: 'DUPLICATE' })
  }
  if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return new AppError(409, 'Bu yozuv boshqa ma’lumotlarga bog‘langan.', { code: 'IN_USE' })
  }
  if (err.code === 'SQLITE_CONSTRAINT_CHECK' || err.code === 'SQLITE_CONSTRAINT_NOTNULL') {
    return new AppError(400, 'Kiritilgan ma’lumotlar noto‘g‘ri.', { code: 'INVALID_DATA' })
  }
  if (err.code === 'SQLITE_BUSY') {
    return new AppError(503, 'Tizim band. Birozdan so‘ng qayta urinib ko‘ring.', { code: 'BUSY' })
  }
  return null
}

/**
 * Converts every error into a JSON response. Only AppError messages reach the
 * client; internal details (stack traces, SQL) are logged, never returned.
 */
export function errorHandler({ log }) {
  // Express recognises error handlers by their four parameters.
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, next) => {
    let error = err instanceof AppError ? err : null

    if (!error && err.type === 'entity.parse.failed') {
      error = new AppError(400, 'So‘rov formati noto‘g‘ri.', { code: 'INVALID_JSON' })
    } else if (!error && err.type === 'entity.too.large') {
      error = new AppError(413, 'So‘rov hajmi juda katta.', { code: 'PAYLOAD_TOO_LARGE' })
    } else if (!error && typeof err.code === 'string' && err.code.startsWith('SQLITE_')) {
      error = fromSqlite(err)
      if (error) log.warn(`SQLite: ${err.code} ${req.method} ${req.originalUrl}`, { id: req.id, message: err.message })
    } else if (!error && Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
      // Client errors raised by Express itself (missing static file, bad charset, ...).
      error = new AppError(err.status, err.status === 404 ? 'Topilmadi.' : GENERIC_MESSAGE, { code: `HTTP_${err.status}` })
    }

    if (!error) {
      log.error(`Unhandled error ${req.method} ${req.originalUrl}`, { id: req.id, error: err.stack || String(err) })
      return res.status(500).json({ error: GENERIC_MESSAGE, code: 'INTERNAL_ERROR', requestId: req.id })
    }

    const body = { error: error.message, code: error.code }
    if (error.fields) body.fields = error.fields
    res.status(error.status).json(body)
  }
}
