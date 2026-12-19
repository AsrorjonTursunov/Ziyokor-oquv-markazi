import { z } from 'zod'
import { optionalIsoDate, optionalPhone, pageQuery, text } from './common.js'

export const TEACHER_STATUSES = ['active', 'inactive']

export const teacherBody = z.object({
  fullName: z
    .string({ error: 'Ism familiyani kiriting.' })
    .trim()
    .min(3, 'Ism familiya kamida 3 ta belgi bo‘lsin.')
    .max(100, 'Ism familiya 100 belgidan oshmasin.'),
  phone: optionalPhone,
  specialization: text(150, 'Mutaxassislik 150 belgidan oshmasin.'),
  // Shown on the website as written, e.g. "8 yil" or "IELTS 8.0, 6 yillik tajriba".
  experience: text(100, 'Tajriba 100 belgidan oshmasin.'),
  hiredDate: optionalIsoDate('Ishga qabul qilingan sanani to‘g‘ri kiriting.'),
  bio: text(2000, 'Ma’lumot 2000 belgidan oshmasin.'),
  status: z.enum(TEACHER_STATUSES, { error: 'Holatni tanlang.' }).default('active'),
  isPublic: z.boolean().default(false),
})

export const teacherListQuery = z.object({
  ...pageQuery,
  status: z.enum(TEACHER_STATUSES).optional(),
})
