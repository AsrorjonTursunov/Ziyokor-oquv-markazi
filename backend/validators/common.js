import { z } from 'zod'

export const uzPhone = z
  .string({ error: 'Telefon raqamini kiriting.' })
  .trim()
  .regex(/^\+998\d{9}$/, 'Telefon raqami +998901234567 ko‘rinishida bo‘lishi kerak.')

// Admin forms accept "+998 90 123-45-67" and store "+998901234567".
const stripPhone = (value) => (typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value)

export const phone = z.preprocess(stripPhone, uzPhone)

/** Empty → null. */
export const optionalPhone = z.preprocess((value) => {
  const stripped = stripPhone(value)
  return stripped === '' || stripped === undefined ? null : stripped
}, uzPhone.nullable())

export const idParams = z.object({
  id: z.coerce.number({ error: 'Noto‘g‘ri ID.' }).int('Noto‘g‘ri ID.').positive('Noto‘g‘ri ID.'),
})

/** A reference to another record in a JSON body. */
export const id = (message = 'Tanlang.') => z.number({ error: message }).int(message).positive(message)

/** Optional reference: null / undefined / '' → null. */
export const optionalId = (message) =>
  z.preprocess((value) => (value === '' || value === undefined ? null : value), id(message).nullable())

/** "true"/"false" query string flag. */
export const queryFlag = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((v) => v === 'true' || v === '1')

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const isRealDate = (value) => {
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** A calendar date 'YYYY-MM-DD'. */
export const isoDate = (message = 'Sanani to‘g‘ri kiriting.') =>
  z.string({ error: message }).trim().regex(DATE_PATTERN, message).refine(isRealDate, message)

/** Optional date: '' / null / undefined → null. */
export const optionalIsoDate = (message) =>
  z.preprocess((value) => (value === '' || value === undefined ? null : value), isoDate(message).nullable())

/** Billing month 'YYYY-MM'. */
export const period = (message = 'Oyni to‘g‘ri tanlang.') =>
  z
    .string({ error: message })
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, message)

/** Free text; missing → ''. */
export const text = (max, message = `${max} belgidan oshmasin.`) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullish()
    .transform((v) => v ?? '')

/** Whole so‘m. */
export const money = (message = 'Summani to‘g‘ri kiriting.') =>
  z.number({ error: message }).int('Summa butun son bo‘lsin.').min(0, 'Summa manfiy bo‘lmasin.').max(1_000_000_000, 'Summa juda katta.')

/** Common list parameters: ?page=1&pageSize=20&q=... */
export const pageQuery = {
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(20),
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => v ?? ''),
}

export const optionalIdQuery = z.coerce.number().int().positive().optional()
