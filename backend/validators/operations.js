import { z } from 'zod'
import { id, isoDate, optionalIdQuery, pageQuery, period, text } from './common.js'

// Applications (TZ §13), attendance (TZ §11) and payments (TZ §12).

export const APPLICATION_STATUSES = ['new', 'review', 'accepted', 'rejected']
export const ATTENDANCE_STATUSES = ['present', 'absent', 'late']
export const PAYMENT_METHODS = ['cash', 'card', 'transfer', 'click', 'payme', 'uzum', 'other']
export const PAYMENT_STATUSES = ['completed', 'cancelled']

const optionalQueryDate = (message) => isoDate(message).optional()

// ── Applications ──

export const applicationListQuery = z.object({
  ...pageQuery,
  status: z.enum(APPLICATION_STATUSES).optional(),
})

export const applicationUpdateBody = z.object({
  status: z.enum(APPLICATION_STATUSES, { error: 'Holatni tanlang.' }),
  adminNote: text(1000, 'Izoh 1000 belgidan oshmasin.'),
})

// ── Attendance ──

const groupIdQuery = z.coerce.number({ error: 'Guruhni tanlang.' }).int('Guruhni tanlang.').positive('Guruhni tanlang.')

export const attendanceSheetQuery = z.object({
  groupId: groupIdQuery,
  date: isoDate('Sanani tanlang.'),
})

export const attendanceSheetBody = z.object({
  groupId: id('Guruhni tanlang.'),
  date: isoDate('Sanani tanlang.'),
  records: z
    .array(
      z.object({
        studentId: id('O‘quvchi noto‘g‘ri.'),
        status: z.enum(ATTENDANCE_STATUSES, { error: 'Holatni tanlang: keldi, kelmadi yoki kechikdi.' }),
        note: text(300, 'Izoh 300 belgidan oshmasin.'),
      }),
      { error: 'Davomat ro‘yxati noto‘g‘ri.' },
    )
    .min(1, 'Kamida bitta o‘quvchini belgilang.')
    .max(500),
})

export const attendanceHistoryQuery = z.object({
  groupId: groupIdQuery,
  from: optionalQueryDate('Boshlanish sanasi noto‘g‘ri.'),
  to: optionalQueryDate('Tugash sanasi noto‘g‘ri.'),
})

export const attendanceReportQuery = z.object({
  groupId: groupIdQuery,
  period: period(),
})

// ── Payments ──

export const paymentBody = z.object({
  studentId: id('O‘quvchini tanlang.'),
  amount: z
    .number({ error: 'Summani kiriting.' })
    .int('Summa butun son bo‘lsin.')
    .min(1, 'Summa 0 dan katta bo‘lsin.')
    .max(1_000_000_000, 'Summa juda katta.'),
  paidDate: isoDate('To‘lov sanasini kiriting.'),
  method: z.enum(PAYMENT_METHODS, { error: 'To‘lov usulini tanlang.' }),
  note: text(500, 'Izoh 500 belgidan oshmasin.'),
  // Generated once when the payment form opens; a repeated submit sends the same key.
  idempotencyKey: z
    .string({ error: 'So‘rov kaliti yo‘q.' })
    .trim()
    .regex(/^[A-Za-z0-9-]{16,64}$/, 'So‘rov kaliti noto‘g‘ri.'),
})

export const paymentListQuery = z.object({
  ...pageQuery,
  from: optionalQueryDate('Boshlanish sanasi noto‘g‘ri.'),
  to: optionalQueryDate('Tugash sanasi noto‘g‘ri.'),
  method: z.enum(PAYMENT_METHODS).optional(),
  status: z.enum(PAYMENT_STATUSES).optional(),
  studentId: optionalIdQuery,
})

export const paymentCancelBody = z.object({
  reason: z
    .string({ error: 'Bekor qilish sababini yozing.' })
    .trim()
    .min(3, 'Bekor qilish sababini yozing.')
    .max(500, 'Sabab 500 belgidan oshmasin.'),
})

export const debtorListQuery = z.object({
  ...pageQuery,
  sort: z.enum(['debt', 'name']).default('debt'),
})
