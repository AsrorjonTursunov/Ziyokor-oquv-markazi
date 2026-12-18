import { z } from 'zod'
import { money, pageQuery, text } from './common.js'

export const COURSE_STATUSES = ['active', 'inactive']

export const courseBody = z.object({
  name: z
    .string({ error: 'Kurs nomini kiriting.' })
    .trim()
    .min(2, 'Kurs nomi kamida 2 ta belgi bo‘lsin.')
    .max(100, 'Kurs nomi 100 belgidan oshmasin.'),
  description: text(2000, 'Tavsif 2000 belgidan oshmasin.'),
  monthlyPrice: money('Oylik narxni kiriting.'),
  durationMonths: z
    .number({ error: 'Davomiylikni oylarda kiriting.' })
    .int('Davomiylik butun son bo‘lsin.')
    .min(1, 'Davomiylik kamida 1 oy.')
    .max(120, 'Davomiylik 120 oydan oshmasin.')
    .nullish()
    .transform((v) => v ?? null),
  status: z.enum(COURSE_STATUSES, { error: 'Holatni tanlang.' }).default('active'),
  isPublic: z.boolean().default(true),
})

export const courseListQuery = z.object({
  ...pageQuery,
  status: z.enum(COURSE_STATUSES).optional(),
})
