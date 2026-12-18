import { z } from 'zod'

export const uzPhone = z
  .string({ error: 'Telefon raqamini kiriting.' })
  .trim()
  .regex(/^\+998\d{9}$/, 'Telefon raqami +998901234567 ko‘rinishida bo‘lishi kerak.')

export const idParams = z.object({
  id: z.coerce.number({ error: 'Noto‘g‘ri ID.' }).int('Noto‘g‘ri ID.').positive('Noto‘g‘ri ID.'),
})

/** "true"/"false" query string flag. */
export const queryFlag = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((v) => v === 'true' || v === '1')
