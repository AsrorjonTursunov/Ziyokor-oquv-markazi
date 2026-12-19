// Turns the published content from /api/public/site into what the website shows.
// Nothing here invents content: empty fields stay empty and their blocks are hidden.
import * as fallback from '../data/content.js'
import { formatPeriod } from './format.js'

/** Used until the API answers, or if it cannot be reached: the static stage-1 content. */
export const FALLBACK_SITE = {
  center: { name: 'ZIYOKOR', ...fallback.center, about: '', logoUrl: null, photoUrl: null },
  courses: fallback.courses.map((c) => ({ name: c.name, description: c.text })),
  teachers: [],
  results: [],
  testimonials: [],
  stats: null,
}

export const DEFAULT_ABOUT = 'Ziyokor — ilm olib, o‘zgarishni istaganlar uchun o‘quv markazi.'

/** "ZIYOKOR" → "ZIYOKOR o‘quv markazi"; a name that already says "markaz" is kept as it is. */
export const centerTitle = (name) => (/markaz/i.test(name) ? name : `${name} o‘quv markazi`)

/** About text split into paragraphs (blank lines in the admin's text). */
export const paragraphs = (text) =>
  (text || DEFAULT_ABOUT)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)

const STAT_LABELS = [
  ['students', 'faol o‘quvchi'],
  ['teachers', 'o‘qituvchi'],
  ['courses', 'kurs'],
  ['groups', 'guruh'],
]
/** Only real, non-zero figures from the database (and only if the admin shows them). */
export const statItems = (stats) =>
  stats ? STAT_LABELS.filter(([k]) => stats[k] > 0).map(([k, label]) => ({ key: k, value: stats[k], label })) : []

const SKILLS = [
  ['listening', 'L', 'Listening'],
  ['reading', 'R', 'Reading'],
  ['writing', 'W', 'Writing'],
  ['speaking', 'S', 'Speaking'],
]
/** The skill scores a result has, e.g. [{ short: 'L', label: 'Listening', value: 60 }]. */
export const resultSkills = (result) =>
  SKILLS.filter(([key]) => result[key] !== null && result[key] !== undefined).map(([key, short, label]) => ({ key, short, label, value: result[key] }))

/** '2026-12-18' → "Dekabr 2026" */
export const examMonth = (isoDate) => (isoDate ? formatPeriod(isoDate.slice(0, 7)) : '')

/** "@ziyokor" → https://t.me/ziyokor; full https links are kept as they are. */
export function socialHref(value, base) {
  if (!value) return null
  return value.startsWith('@') ? `${base}${value.slice(1)}` : value
}

/** "+998901234567" → "+998 90 123 45 67" (display only; links keep the plain number). */
export function formatPhone(phone) {
  const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone ?? '')
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone
}

/** Opens the address in a map (a link only: no third-party map is embedded in the page). */
export const mapHref = (address) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

/** Contact details the admin has filled in; `any` is false when there is nothing to show. */
export function contactInfo(center) {
  const phones = [center.phone, center.phone2].filter(Boolean)
  const telegram = socialHref(center.telegram, 'https://t.me/')
  const instagram = socialHref(center.instagram, 'https://instagram.com/')
  const any = Boolean(center.address || center.hours || center.email || phones.length || telegram || instagram)
  return { phones, telegram, instagram, any }
}

/**
 * Sections in page order, for the menu. Sections with no published content are
 * left out (and not rendered), so the site never shows "coming soon" blocks.
 */
export function siteSections(site) {
  return [
    { id: 'haqida', label: 'Biz haqimizda', show: true },
    { id: 'kurslar', label: 'Kurslar', show: true },
    { id: 'oqituvchilar', label: 'O‘qituvchilar', show: site.teachers.length > 0 },
    { id: 'natijalar', label: 'Natijalar', show: site.results.length > 0 },
    { id: 'fikrlar', label: 'Fikrlar', show: site.testimonials.length > 0, menu: false },
    { id: 'aloqa', label: 'Aloqa', show: true },
  ].filter((s) => s.show)
}
