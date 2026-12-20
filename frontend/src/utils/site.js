// Turns the published content from /api/public/site into what the website shows.
// Nothing here invents content: empty fields stay empty and their blocks are hidden.
import * as fallback from '../data/content.js'
import { formatMoney, formatPeriod } from './format.js'
import { WEEKDAYS } from './labels.js'

/** Used until the API answers, or if it cannot be reached: the static stage-1 content. */
export const FALLBACK_SITE = {
  center: { name: 'ZIYOKOR', ...fallback.center, about: '', approach: '', mission: '', mapQuery: '', wisdom: '', logoUrl: null, photoUrl: null },
  courses: fallback.courses.map((c) => ({ name: c.name, description: c.text, monthlyPrice: 0, durationMonths: null, teachers: [], schedule: [] })),
  teachers: [],
  results: [],
  testimonials: [],
  stats: null,
}

export const DEFAULT_ABOUT = 'Ziyokor — ilm olib, o‘zgarishni istaganlar uchun o‘quv markazi.'

/** The saying shown after an application is sent, until the admin writes their own. */
export const DEFAULT_WISDOM = 'O‘qigan inson xor bo‘lmaydi.'

/** The admin's sayings (one per line), or the default one. */
export function wisdomList(text) {
  const lines = String(text ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  return lines.length ? lines : [DEFAULT_WISDOM]
}

/** One saying from the list; `seed` is a number in [0, 1) picked when the form was sent. */
export const pickWisdom = (text, seed) => {
  const list = wisdomList(text)
  return list[Math.min(list.length - 1, Math.floor(seed * list.length))]
}

/**
 * Breaks a saying into lines of words that are about the same length, so it reads like
 * lettering on a wall: "O‘qigan inson / xor bo‘lmaydi." Longer sayings get more lines.
 */
export function sayingLines(saying) {
  const words = saying.split(/\s+/).filter(Boolean)
  const width = saying.length <= 36 ? 16 : saying.length <= 70 ? 24 : 30
  const count = Math.min(words.length, Math.max(1, Math.round(saying.length / width)))
  const target = saying.length / count
  const lines = [[]]
  let pos = 0
  for (const word of words) {
    if (lines.at(-1).length && lines.length < count && pos + word.length / 2 > target * lines.length) lines.push([])
    lines.at(-1).push(word)
    pos += word.length + 1
  }
  return lines
}

/** "ZIYOKOR" → "ZIYOKOR o‘quv markazi"; a name that already says "markaz" is kept as it is. */
export const centerTitle = (name) => (/markaz/i.test(name) ? name : `${name} o‘quv markazi`)

/** Text split into paragraphs (blank lines in the admin's text). */
export const paragraphs = (text) =>
  (text || '')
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

// ── Courses ──────────────────────────────────────────────────────────────────

/** "Ingliz tili (CEFR)" → "ingliz-tili-cefr" (Uzbek apostrophes dropped: o‘ → o). */
function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[‘’ʻʼ'`]/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/** The course page address, e.g. /kurslar/3-ingliz-tili-cefr; null for the offline list (no ids). */
export function courseHref(course) {
  if (!course?.id) return null
  const slug = slugify(course.name)
  return `/kurslar/${course.id}${slug ? `-${slug}` : ''}`
}

/** "3-ingliz-tili" → 3; anything without a leading id → null. */
export function courseIdFromSlug(slug) {
  const match = /^(\d+)(?:-|$)/.exec(slug ?? '')
  return match ? Number(match[1]) : null
}

/** 450000 → "450 000 so‘m"; no price (0) → '' so the line is hidden. */
export const priceText = (amount) => (amount > 0 ? formatMoney(amount) : '')

/** One lesson time of a course: { short: 'Du, Ch, Ju', full: 'Dushanba, Chorshanba, Juma', time: '14:00–15:30' } */
export function lessonTime({ days, startTime, endTime }) {
  const names = days.map((d) => WEEKDAYS.find((w) => w.value === d)).filter(Boolean)
  return {
    short: names.map((w) => w.short).join(', '),
    full: names.map((w) => w.label).join(', '),
    time: `${startTime}–${endTime}`,
  }
}

// ── Contacts ─────────────────────────────────────────────────────────────────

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

/** Where the map points: the admin's coordinates or place name, otherwise the address. */
export const mapPlace = (center) => (center.mapQuery || center.address || '').trim()

/** Opens the place in Google Maps (a new tab). */
export const mapHref = (place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`

/** The embedded map (allowed by the site's Content Security Policy: frame-src www.google.com). */
export const mapEmbedSrc = (place) => `https://www.google.com/maps?q=${encodeURIComponent(place)}&z=16&hl=uz&output=embed`

/** Teacher id → published photo, for the small portraits on course cards. */
export const teacherPhotos = (teachers = []) => Object.fromEntries(teachers.filter((t) => t.photoUrl).map((t) => [t.id, t.photoUrl]))

/** Contact details the admin has filled in; `any` is false when there is nothing to show. */
export function contactInfo(center) {
  const phones = [center.phone, center.phone2].filter(Boolean)
  const telegram = socialHref(center.telegram, 'https://t.me/')
  const instagram = socialHref(center.instagram, 'https://instagram.com/')
  const any = Boolean(center.address || center.hours || center.email || phones.length || telegram || instagram)
  return { phones, telegram, instagram, any }
}

/**
 * Sections of the home page in order. Sections with no published content are left
 * out (and not rendered), so the site never shows "coming soon" blocks. `menu: false`
 * keeps a section out of the header menu (it stays in the footer).
 */
export function siteSections(site) {
  return [
    { id: 'haqida', label: 'Biz haqimizda', show: true },
    { id: 'kurslar', label: 'Kurslar', show: true },
    { id: 'oqituvchilar', label: 'O‘qituvchilar', show: site.teachers.length > 0 },
    { id: 'natijalar', label: 'Natijalar', show: site.results.length > 0 },
    { id: 'afzalliklar', label: 'Nega aynan biz', show: true, menu: false },
    { id: 'fikrlar', label: 'Fikrlar', show: site.testimonials.length > 0, menu: false },
    { id: 'aloqa', label: 'Aloqa', show: true },
  ].filter((s) => s.show)
}

/** The option in the application form for the hero's "Bepul konsultatsiya" button. */
export const CONSULTATION = 'Bepul konsultatsiya'
