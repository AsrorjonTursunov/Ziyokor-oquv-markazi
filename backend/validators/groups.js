import { z } from 'zod'
import { id, isoDate, money, optionalId, optionalIdQuery, optionalIsoDate, pageQuery, text } from './common.js'

export const GROUP_STATUSES = ['active', 'paused', 'finished']
export const DISCOUNT_TYPES = ['none', 'percent', 'amount']

const time = (message) => z.string({ error: message }).trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, message)

export const groupBody = z
  .object({
    name: z
      .string({ error: 'Guruh nomini kiriting.' })
      .trim()
      .min(1, 'Guruh nomini kiriting.')
      .max(100, 'Guruh nomi 100 belgidan oshmasin.'),
    courseId: id('Kursni tanlang.'),
    teacherId: optionalId('O‘qituvchini tanlang.'),
    lessonDays: z
      .array(z.number().int().min(1).max(7), { error: 'Dars kunlarini tanlang.' })
      .min(1, 'Kamida bitta dars kunini tanlang.')
      .max(7)
      .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
    startTime: time('Boshlanish vaqtini kiriting.'),
    endTime: time('Tugash vaqtini kiriting.'),
    room: text(50, 'Xona nomi 50 belgidan oshmasin.'),
    capacity: z
      .number({ error: 'Sig‘imni raqamda kiriting.' })
      .int()
      .min(1, 'Sig‘im kamida 1 bo‘lsin.')
      .max(500, 'Sig‘im 500 dan oshmasin.')
      .nullish()
      .transform((v) => v ?? null),
    startDate: optionalIsoDate('Boshlanish sanasini to‘g‘ri kiriting.'),
    status: z.enum(GROUP_STATUSES, { error: 'Holatni tanlang.' }).default('active'),
  })
  .refine((g) => g.endTime > g.startTime, { path: ['endTime'], message: 'Tugash vaqti boshlanish vaqtidan keyin bo‘lsin.' })

export const groupListQuery = z.object({
  ...pageQuery,
  status: z.enum(GROUP_STATUSES).optional(),
  courseId: optionalIdQuery,
  teacherId: optionalIdQuery,
})

// ── Enrollment: a student in a group, with a fixed monthly fee and discount ──

const enrollmentTerms = {
  monthlyFee: money('Oylik to‘lovni kiriting.'),
  discountType: z.enum(DISCOUNT_TYPES, { error: 'Chegirma turini tanlang.' }).default('none'),
  discountValue: z.number({ error: 'Chegirmani raqamda kiriting.' }).int('Chegirma butun son bo‘lsin.').min(0, 'Chegirma manfiy bo‘lmasin.').default(0),
}

/** Adds the discount rules to an object schema that has the enrollment terms. */
export const withDiscountRules = (schema) =>
  schema
    .transform((v) => (v.discountType === 'none' ? { ...v, discountValue: 0 } : v))
    .superRefine((v, ctx) => {
      if (v.discountType === 'percent' && v.discountValue > 100) {
        ctx.addIssue({ code: 'custom', path: ['discountValue'], message: 'Chegirma 100% dan oshmasin.' })
      }
      if (v.discountType === 'amount' && v.discountValue > v.monthlyFee) {
        ctx.addIssue({ code: 'custom', path: ['discountValue'], message: 'Chegirma oylik to‘lovdan oshmasin.' })
      }
      if (v.discountType !== 'none' && v.discountValue === 0) {
        ctx.addIssue({ code: 'custom', path: ['discountValue'], message: 'Chegirma miqdorini kiriting.' })
      }
    })

const joinedDate = isoDate('Guruhga qo‘shilgan sanani kiriting.')

/** POST /groups/:id/students */
export const enrollStudentBody = withDiscountRules(z.object({ studentId: id('O‘quvchini tanlang.'), joinedDate, ...enrollmentTerms }))

/** Enrollment created together with a new student. */
export const newStudentEnrollment = withDiscountRules(z.object({ groupId: id('Guruhni tanlang.'), joinedDate, ...enrollmentTerms }))

/** PUT /enrollments/:id: fee and discount (the dates are changed by leaving or removing). */
export const enrollmentTermsBody = withDiscountRules(z.object(enrollmentTerms))

export const leaveGroupBody = z.object({
  leftDate: isoDate('Guruhdan chiqqan sanani kiriting.'),
})
