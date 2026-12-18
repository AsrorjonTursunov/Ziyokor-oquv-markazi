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
