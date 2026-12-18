import { z } from 'zod'
import { isoDate, optionalIdQuery, optionalIsoDate, optionalPhone, pageQuery, phone, text } from './common.js'
import { newStudentEnrollment } from './groups.js'

export const STUDENT_STATUSES = ['active', 'inactive']
export const STUDENT_SORTS = ['name', 'newest', 'debt']

export const studentBody = z.object({
  fullName: z
    .string({ error: 'Ism familiyani kiriting.' })
    .trim()
    .min(3, 'Ism familiya kamida 3 ta belgi bo‘lsin.')
    .max(100, 'Ism familiya 100 belgidan oshmasin.'),
  phone,
  parentName: text(100, 'Ota-ona ismi 100 belgidan oshmasin.'),
  parentPhone: optionalPhone,
  birthDate: optionalIsoDate('Tug‘ilgan sanani to‘g‘ri kiriting.'),
  enrolledDate: isoDate('Ro‘yxatdan o‘tgan sanani kiriting.'),
  notes: text(2000, 'Izoh 2000 belgidan oshmasin.'),
})

/** POST /students: optionally enrolled in a group in the same step. */
export const createStudentBody = studentBody.extend({
  enrollment: newStudentEnrollment.nullish().transform((v) => v ?? null),
  applicationId: z.number().int().positive().nullish().transform((v) => v ?? null),
})

export const studentStatusBody = z.object({
  status: z.enum(STUDENT_STATUSES, { error: 'Holatni tanlang.' }),
})

export const studentListQuery = z.object({
  ...pageQuery,
  status: z.enum(STUDENT_STATUSES).optional(),
  courseId: optionalIdQuery,
  groupId: optionalIdQuery,
  debt: z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  sort: z.enum(STUDENT_SORTS).default('name'),
})

/** GET /students/options?q=: a short list for pickers. */
export const studentOptionsQuery = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => v ?? ''),
  status: z.enum(STUDENT_STATUSES).optional(),
  excludeGroupId: optionalIdQuery,
})
