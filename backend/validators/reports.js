import { z } from 'zod'
import { optionalIdQuery, optionalIsoDate } from './common.js'

// Reports (TZ §15). Every report reads a date range; missing ends get
// report-specific defaults in the service.

export const REPORTS = ['revenue', 'students', 'attendance', 'debt', 'courses', 'teachers']
export const GRANULARITIES = ['day', 'month', 'year']
export const EXPORT_FORMATS = ['pdf', 'xlsx']

const DAY = 86_400_000
const days = (from, to) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY

// Longest range per granularity, so a chart never gets thousands of points.
const MAX_DAYS = { day: 92, month: 366 * 5, year: 366 * 30 }

const range = {
  from: optionalIsoDate('Boshlanish sanasini to‘g‘ri kiriting.'),
  to: optionalIsoDate('Tugash sanasini to‘g‘ri kiriting.'),
}

const orderedRange = (schema, maxDays) =>
  schema
    .refine((v) => !v.from || !v.to || v.from <= v.to, { path: ['to'], message: 'Tugash sanasi boshlanishdan oldin bo‘lmasin.' })
    .refine((v) => !v.from || !v.to || days(v.from, v.to) <= maxDays(v), {
      path: ['from'],
      message: 'Sana oralig‘i juda katta: qisqaroq davr tanlang.',
    })

export const reportParams = z.object({ report: z.enum(REPORTS, { error: 'Bunday hisobot yo‘q.' }) })

export const reportQueries = {
  revenue: orderedRange(
    z.object({ ...range, granularity: z.enum(GRANULARITIES, { error: 'Davrni tanlang.' }).default('month') }),
    (v) => MAX_DAYS[v.granularity],
  ),
  students: orderedRange(z.object(range), () => MAX_DAYS.month),
  attendance: orderedRange(z.object({ ...range, groupId: optionalIdQuery }), () => MAX_DAYS.month),
  debt: z.object({}),
  courses: orderedRange(z.object(range), () => MAX_DAYS.month),
  teachers: orderedRange(z.object(range), () => MAX_DAYS.month),
}

export const exportQuery = z.object({ format: z.enum(EXPORT_FORMATS, { error: 'Formatni tanlang: PDF yoki Excel.' }) })
