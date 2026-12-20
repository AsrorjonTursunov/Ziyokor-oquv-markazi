import { z } from 'zod'
import { optionalPhone, text } from './common.js'

// Settings (TZ §17), admin profile, website content (TZ §4) and image uploads.

const optionalEmail = z
  .string()
  .trim()
  .max(100, 'Email 100 belgidan oshmasin.')
  .nullish()
  .transform((v) => v ?? '')
  .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Email manzilini to‘g‘ri kiriting.')

// Telegram / Instagram: "@username" or a full https link.
const socialLink = (label) =>
  z
    .string()
    .trim()
    .max(200, `${label} 200 belgidan oshmasin.`)
    .nullish()
    .transform((v) => v ?? '')
    .refine((v) => v === '' || /^@[A-Za-z0-9._]{3,64}$/.test(v) || /^https:\/\/[^\s<>"']+$/.test(v), `${label}: @username yoki https:// bilan boshlanadigan havola kiriting.`)

// Sayings shown on the website after an application is sent: one per line, a random one
// each time. Stored without blank lines or extra spaces.
const WISDOM_LINES = 10
const WISDOM_LINE_MAX = 120
const wisdom = text(1300, 'Matn juda uzun.')
  .transform((v) => v.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))
  .refine((lines) => lines.length <= WISDOM_LINES, `Ko‘pi bilan ${WISDOM_LINES} ta hikmat yozing.`)
  .refine((lines) => lines.every((line) => line.length <= WISDOM_LINE_MAX), `Har bir hikmat ${WISDOM_LINE_MAX} belgidan oshmasin.`)
  .transform((lines) => lines.join('\n'))

export const centerSettingsBody = z.object({
  name: z.string({ error: 'Markaz nomini kiriting.' }).trim().min(2, 'Markaz nomini kiriting.').max(100, 'Nom 100 belgidan oshmasin.'),
  phone: optionalPhone,
  phone2: optionalPhone,
  address: text(300, 'Manzil 300 belgidan oshmasin.'),
  landmark: text(200, 'Mo‘ljal 200 belgidan oshmasin.'),
  // Coordinates ("41.311, 69.279") or a place name for the map on the website; empty → the address is used.
  mapQuery: text(200, 'Xaritadagi joy 200 belgidan oshmasin.'),
  hours: text(200, 'Ish vaqti 200 belgidan oshmasin.'),
  email: optionalEmail,
  telegram: socialLink('Telegram'),
  instagram: socialLink('Instagram'),
  about: text(2000, 'Matn 2000 belgidan oshmasin.'),
  approach: text(1500, 'Matn 1500 belgidan oshmasin.'),
  mission: text(1500, 'Matn 1500 belgidan oshmasin.'),
  wisdom,
})

export const systemSettingsBody = z.object({
  dueDay: z.number({ error: 'To‘lov kunini kiriting.' }).int('Butun son kiriting.').min(1, '1 dan 28 gacha kiriting.').max(28, '1 dan 28 gacha kiriting.'),
  reminderDaysBefore: z.number({ error: 'Kun sonini kiriting.' }).int('Butun son kiriting.').min(0, '0 dan 10 gacha kiriting.').max(10, '0 dan 10 gacha kiriting.'),
  showStats: z.boolean({ error: 'Ha yoki yo‘q.' }),
})

/** A resized image from the browser as a data URL (≤ 1 MB after decoding). */
export const imageBody = z.object({
  image: z.string({ error: 'Rasmni tanlang.' }).max(1_400_000, 'Rasm hajmi 1 MB dan oshmasin.'),
})

export const profileBody = z.object({
  fullName: z.string({ error: 'Ismingizni kiriting.' }).trim().min(2, 'Ismingizni kiriting.').max(100, 'Ism 100 belgidan oshmasin.'),
  username: z
    .string({ error: 'Loginni kiriting.' })
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,32}$/, 'Login 3–32 belgi: lotin harflari, raqamlar, nuqta, chiziqcha yoki pastki chiziq.'),
  // Required only when the login changes.
  currentPassword: z.string().max(200).optional().default(''),
})

export const passwordChangeBody = z
  .object({
    currentPassword: z.string({ error: 'Joriy parolni kiriting.' }).min(1, 'Joriy parolni kiriting.').max(200),
    newPassword: z.string({ error: 'Yangi parolni kiriting.' }).min(1, 'Yangi parolni kiriting.').max(200, 'Parol juda uzun.'),
    confirmPassword: z.string({ error: 'Yangi parolni takrorlang.' }).max(200),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ['confirmPassword'], message: 'Parollar bir xil emas.' })

export const testimonialBody = z.object({
  authorName: z.string({ error: 'Muallif ismini kiriting.' }).trim().min(2, 'Muallif ismini kiriting.').max(100, 'Ism 100 belgidan oshmasin.'),
  authorRole: text(100, 'Izoh 100 belgidan oshmasin.'),
  text: z.string({ error: 'Fikr matnini kiriting.' }).trim().min(10, 'Fikr kamida 10 ta belgi bo‘lsin.').max(1000, 'Fikr 1000 belgidan oshmasin.'),
  isPublished: z.boolean().default(false),
  sortOrder: z.number().int().min(0).max(999).default(0),
})
