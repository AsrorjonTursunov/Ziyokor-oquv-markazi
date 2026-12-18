/**
 * An error whose message is safe to show to the user.
 * Anything that is not an AppError is reported as a generic server error.
 */
export class AppError extends Error {
  constructor(status, message, { code, fields } = {}) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export const badRequest = (message, options) => new AppError(400, message, { code: 'BAD_REQUEST', ...options })
export const unauthorized = (message = 'Avval tizimga kiring.', options) => new AppError(401, message, { code: 'UNAUTHENTICATED', ...options })
export const forbidden = (message = 'Bu amalga ruxsat yo‘q.', options) => new AppError(403, message, { code: 'FORBIDDEN', ...options })
export const notFound = (message = 'Ma’lumot topilmadi.', options) => new AppError(404, message, { code: 'NOT_FOUND', ...options })
export const conflict = (message, options) => new AppError(409, message, { code: 'CONFLICT', ...options })
