// Uzbek labels and badge tones for values stored in the database.

export const APPLICATION_STATUS = {
  new: { label: 'Yangi', tone: 'gold' },
  review: { label: 'Ko‘rib chiqilmoqda', tone: 'info' },
  accepted: { label: 'Qabul qilindi', tone: 'success' },
  rejected: { label: 'Rad etildi', tone: 'danger' },
}

export const PAYMENT_METHOD = {
  cash: 'Naqd',
  card: 'Karta',
  transfer: 'Bank o‘tkazmasi',
  click: 'Click',
  payme: 'Payme',
  uzum: 'Uzum',
  other: 'Boshqa',
}

export const NOTIFICATION_TYPE = {
  application: 'Ariza',
  payment_due: 'To‘lov muddati',
  debt: 'Qarzdorlik',
  new_student: 'Yangi o‘quvchi',
  system: 'Tizim',
}

/** Badge for a status value: { label, tone }. */
export const ACTIVE_STATUS = {
  active: { label: 'Faol', tone: 'success' },
  inactive: { label: 'Nofaol', tone: 'neutral' },
}

export const GROUP_STATUS = {
  active: { label: 'Faol', tone: 'success' },
  paused: { label: 'To‘xtatilgan', tone: 'warning' },
  finished: { label: 'Tugagan', tone: 'neutral' },
}

export const DISCOUNT_TYPE = {
  none: 'Chegirmasiz',
  percent: 'Foizda (%)',
  amount: 'Summada (so‘m)',
}

/** ISO weekdays: 1 = Monday ... 7 = Sunday. */
export const WEEKDAYS = [
  { value: 1, short: 'Du', label: 'Dushanba' },
  { value: 2, short: 'Se', label: 'Seshanba' },
  { value: 3, short: 'Ch', label: 'Chorshanba' },
  { value: 4, short: 'Pa', label: 'Payshanba' },
  { value: 5, short: 'Ju', label: 'Juma' },
  { value: 6, short: 'Sh', label: 'Shanba' },
  { value: 7, short: 'Ya', label: 'Yakshanba' },
]

export const ATTENDANCE_STATUS = {
  present: { label: 'Keldi', tone: 'success' },
  late: { label: 'Kechikdi', tone: 'warning' },
  absent: { label: 'Kelmadi', tone: 'danger' },
}

/** Monthly schedule row state (payments allocated oldest month first). */
export const CHARGE_STATE = {
  paid: { label: 'To‘langan', tone: 'success' },
  partial: { label: 'Qisman to‘langan', tone: 'warning' },
  unpaid: { label: 'To‘lanmagan', tone: 'danger' },
  cancelled: { label: 'Bekor qilingan', tone: 'neutral' },
}

export const PAYMENT_STATUS = {
  completed: { label: 'Qabul qilingan', tone: 'success' },
  cancelled: { label: 'Bekor qilingan', tone: 'neutral' },
}

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

/** Result types: since 2026-12-19 national certificates and other results too, not only CEFR. */
export const EXAM_TYPES = [
  { value: 'cefr', label: 'CEFR (Multilevel)', short: 'CEFR' },
  { value: 'ielts', label: 'IELTS', short: 'IELTS' },
  { value: 'milliy', label: 'Milliy sertifikat', short: 'Milliy sertifikat' },
  { value: 'other', label: 'Boshqa', short: 'Boshqa yutuq' },
]
export const examTypeLabel = (type) => EXAM_TYPES.find((t) => t.value === type)?.short ?? 'Boshqa yutuq'

/** National certificate grades, highest first. */
export const NATIONAL_GRADES = ['A+', 'A', 'B+', 'B', 'C+', 'C']

/** Suggestions for the subject field only: any subject can be typed. */
export const SUBJECT_SUGGESTIONS = [
  'Matematika', 'Ona tili va adabiyot', 'O‘zbekiston tarixi', 'Ingliz tili', 'Rus tili',
  'Biologiya', 'Kimyo', 'Fizika', 'Geografiya', 'Huquq',
]

/** What a result is about: "Milliy sertifikat · Matematika", or its own name for other results. */
export function resultTitle(r) {
  if (r.examType === 'other') return [r.examName || 'Yutuq', r.subject].filter(Boolean).join(' · ')
  return [r.examName || examTypeLabel(r.examType), r.subject].filter(Boolean).join(' · ')
}

/** The headline mark of a result: CEFR level, national grade, or the overall score. */
export const resultMark = (r) => r.cefrLevel || r.grade || null

/** The four skills of an exam result (TZ §14). */
export const SKILLS = [
  { key: 'listening', label: 'Listening' },
  { key: 'reading', label: 'Reading' },
  { key: 'writing', label: 'Writing' },
  { key: 'speaking', label: 'Speaking' },
]
