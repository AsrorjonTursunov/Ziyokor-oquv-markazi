import { z } from 'zod'
import { uzPhone } from './common.js'

// Same rules as the stage-1 endpoint: name 3–80, +998 phone, course 1–80, note ≤ 500.
export const APPLICATION_ERROR = 'Ism, telefon (+998901234567) va kursni to‘g‘ri kiriting.'

export const applicationSchema = z.object({
  name: z
    .string({ error: 'Ism familiyani kiriting.' })
    .trim()
    .min(3, 'Ism familiya kamida 3 ta belgidan iborat bo‘lsin.')
    .max(80, 'Ism familiya 80 belgidan oshmasin.'),
  phone: uzPhone,
  course: z.string({ error: 'Kursni tanlang.' }).trim().min(1, 'Kursni tanlang.').max(80, 'Kurs nomi juda uzun.'),
  note: z
    .string()
    .trim()
    .max(500, 'Izoh 500 belgidan oshmasin.')
    .nullish()
    .transform((v) => v ?? ''),
})
