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

/** The four skills of an exam result (TZ §14). */
export const SKILLS = [
  { key: 'listening', label: 'Listening' },
  { key: 'reading', label: 'Reading' },
  { key: 'writing', label: 'Writing' },
  { key: 'speaking', label: 'Speaking' },
]
