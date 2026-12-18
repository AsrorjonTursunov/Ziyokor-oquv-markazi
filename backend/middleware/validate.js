import { z } from 'zod'
import { AppError } from '../utils/AppError.js'

// Built-in validation messages in Uzbek; schemas add friendlier custom messages.
z.config(z.locales.uz())

export function toValidationError(zodError, message = 'Kiritilgan ma’lumotlarni tekshiring.') {
  const fields = {}
  for (const issue of zodError.issues) {
    const key = issue.path.join('.') || '_'
    fields[key] ??= issue.message
  }
  return new AppError(400, message, { code: 'VALIDATION_ERROR', fields })
}

/**
 * Validates req[source] against a zod schema. The parsed (trimmed, coerced,
 * unknown-keys-stripped) value is stored in req.valid[source]; handlers must use it.
 */
export function validate(schema, source = 'body', { message } = {}) {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {})
    if (!result.success) return next(toValidationError(result.error, message))
    req.valid ??= {}
    req.valid[source] = result.data
    next()
  }
}
