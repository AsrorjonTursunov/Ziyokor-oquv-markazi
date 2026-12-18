import { z } from 'zod'
import { id, isoDate, optionalIdQuery, pageQuery, queryFlag, text } from './common.js'

// Exam results (TZ §14): four skills, overall score and CEFR level.

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const SCORES = ['listening', 'reading', 'writing', 'speaking', 'overall']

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
    examName: text(100, 'Imtihon nomi 100 belgidan oshmasin.'),
    examDate: isoDate('Imtihon sanasini kiriting.'),
    listening: score('Listening'),
    reading: score('Reading'),
    writing: score('Writing'),
    speaking: score('Speaking'),
    overall: score('Umumiy natija'),
    cefrLevel: z.preprocess((v) => (v === '' || v === undefined ? null : v), z.enum(CEFR_LEVELS, { error: 'CEFR darajasini tanlang.' }).nullable()),
    note: text(500, 'Izoh 500 belgidan oshmasin.'),
    isPublic: z.boolean().default(false),
  })
  .refine((v) => SCORES.some((k) => v[k] !== null) || v.cefrLevel !== null, {
    path: ['overall'],
    message: 'Kamida bitta ball yoki CEFR darajasini kiriting.',
  })

export const resultListQuery = z.object({
  ...pageQuery,
  studentId: optionalIdQuery,
  cefr: z.enum(CEFR_LEVELS).optional(),
  published: queryFlag,
  from: isoDate('Boshlanish sanasi noto‘g‘ri.').optional(),
  to: isoDate('Tugash sanasi noto‘g‘ri.').optional(),
})
