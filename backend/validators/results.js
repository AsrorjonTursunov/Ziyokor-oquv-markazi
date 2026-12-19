import { z } from 'zod'
import { id, isoDate, optionalIdQuery, pageQuery, queryFlag, text } from './common.js'

// Exam results (TZ §14): four skills, overall score and CEFR level. Since 2026-12-19 also
// IELTS, the national certificate (Milliy sertifikat: subject, score, grade A+ … C) and
// other results such as olympiads.

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
export const EXAM_TYPES = ['cefr', 'ielts', 'milliy', 'other']
export const NATIONAL_GRADES = ['A+', 'A', 'B+', 'B', 'C+', 'C']
const SCORES = ['listening', 'reading', 'writing', 'speaking', 'overall']
const orNull = (v) => (v === '' || v === undefined ? null : v)

// 0–100 with at most one decimal: fits IELTS bands (6.5) and multilevel scores (58).
const score = (label) =>
  z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z
      .number({ error: `${label}: son kiriting.` })
      .min(0, `${label}: 0 dan 100 gacha.`)
      .max(100, `${label}: 0 dan 100 gacha.`)
      .refine((v) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-9, `${label}: ko‘pi bilan bitta kasr xona.`)
      .nullable(),
  )

export const resultBody = z
  .object({
    studentId: id('O‘quvchini tanlang.'),
    // Clients written before the types existed send none: their results were CEFR-style.
    examType: z.enum(EXAM_TYPES, { error: 'Imtihon turini tanlang.' }).default('cefr'),
    examName: text(100, 'Imtihon nomi 100 belgidan oshmasin.'),
    subject: text(80, 'Fan nomi 80 belgidan oshmasin.'),
    grade: z.preprocess(orNull, z.enum(NATIONAL_GRADES, { error: 'Darajani tanlang: A+, A, B+, B, C+ yoki C.' }).nullable()),
    examDate: isoDate('Imtihon sanasini kiriting.'),
    listening: score('Listening'),
    reading: score('Reading'),
    writing: score('Writing'),
    speaking: score('Speaking'),
    overall: score('Umumiy natija'),
    cefrLevel: z.preprocess(orNull, z.enum(CEFR_LEVELS, { error: 'CEFR darajasini tanlang.' }).nullable()),
    note: text(500, 'Izoh 500 belgidan oshmasin.'),
    isPublic: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const issue = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message })
    if (v.examType === 'milliy') {
      if (!v.subject) issue('subject', 'Fanni kiriting (masalan, Matematika).')
      if (v.overall === null && v.grade === null) issue('grade', 'Ball yoki darajani kiriting.')
    } else if (v.examType === 'other') {
      if (!v.examName) issue('examName', 'Imtihon yoki yutuq nomini kiriting.')
    } else if (!SCORES.some((k) => v[k] !== null) && v.cefrLevel === null) {
      issue('overall', 'Kamida bitta ball yoki CEFR darajasini kiriting.')
    }
  })
  // The grade belongs to the national certificate only.
  .transform((v) => (v.examType === 'milliy' ? v : { ...v, grade: null }))

export const resultListQuery = z.object({
  ...pageQuery,
  studentId: optionalIdQuery,
  type: z.enum(EXAM_TYPES).optional(),
  cefr: z.enum(CEFR_LEVELS).optional(),
  published: queryFlag,
  from: isoDate('Boshlanish sanasi noto‘g‘ri.').optional(),
  to: isoDate('Tugash sanasi noto‘g‘ri.').optional(),
})
