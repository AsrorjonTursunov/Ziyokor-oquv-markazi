// Turns the published content from /api/public/site into what the website shows.
import * as fallback from '../data/content.js'

/** Used until the API answers, or if it cannot be reached: the static stage-1 content. */
export const FALLBACK_SITE = {
  center: { name: 'ZIYOKOR', ...fallback.center, about: '', logoUrl: null },
  courses: fallback.courses.map((c) => ({ name: c.name, description: c.text })),
  teachers: [],
  results: [],
  testimonials: [],
  stats: null,
}

const score = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ','))

export const courseItems = (courses) =>
  courses.map((c) => ({
    name: c.name,
    text: [c.description, c.durationMonths && `Davomiyligi: ${c.durationMonths} oy.`].filter(Boolean).join(' '),
  }))

export const teacherItems = (teachers) =>
  teachers.map((t) => ({ name: t.fullName, meta: t.specialization, text: t.bio, image: t.photoUrl }))

export const resultItems = (results) =>
  results.map((r) => {
    const skills = [['L', r.listening], ['R', r.reading], ['W', r.writing], ['S', r.speaking]]
      .filter(([, v]) => v !== null)
      .map(([k, v]) => `${k} ${score(v)}`)
      .join(' · ')
    return {
      name: r.name,
      meta: [r.cefrLevel, r.examName].filter(Boolean).join(' · '),
      text: [r.overall !== null && `Umumiy natija: ${score(r.overall)}`, skills].filter(Boolean).join('. '),
    }
  })

export const reviewItems = (testimonials) => testimonials.map((t) => ({ name: t.authorName, meta: t.authorRole, text: `“${t.text}”` }))

const STAT_LABELS = [
  ['students', 'faol o‘quvchi'],
  ['teachers', 'o‘qituvchi'],
  ['courses', 'kurs'],
  ['groups', 'guruh'],
]
/** Only real, non-zero figures from the database. */
export const statItems = (stats) => (stats ? STAT_LABELS.filter(([k]) => stats[k] > 0).map(([k, label]) => ({ name: String(stats[k]), text: label })) : [])

/** "@ziyokor" → https://t.me/ziyokor; full https links are kept as they are. */
export function socialHref(value, base) {
  if (!value) return null
  return value.startsWith('@') ? `${base}${value.slice(1)}` : value
}
