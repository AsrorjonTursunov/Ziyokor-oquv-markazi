import {
  Award, Bell, BookOpen, CalendarCheck, ChartColumn, GraduationCap, Inbox,
  LayoutDashboard, Presentation, Settings, UsersRound, Wallet,
} from 'lucide-react'

/**
 * Admin sidebar, in the order given by TZ §5. `phase` marks modules that are
 * scheduled for a later development phase and not built yet.
 */
export const ADMIN_NAV = [
  { path: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/admin/students', label: 'O‘quvchilar', icon: GraduationCap, phase: 3, summary: 'O‘quvchilarni qo‘shish, tahrirlash, qidirish, guruh va kursga biriktirish, har bir o‘quvchining profili, davomat va to‘lov tarixi.' },
  { path: '/admin/teachers', label: 'O‘qituvchilar', icon: Presentation, phase: 3, summary: 'O‘qituvchilar ro‘yxati, mutaxassisligi, biriktirilgan guruhlar va o‘quvchilar soni, o‘qituvchi profili.' },
  { path: '/admin/courses', label: 'Kurslar', icon: BookOpen, phase: 3, summary: 'Kurslarni yaratish va tahrirlash: nomi, tavsifi, oylik narxi, davomiyligi, holati va guruhlari.' },
  { path: '/admin/groups', label: 'Guruhlar', icon: UsersRound, phase: 3, summary: 'Guruhlar, o‘qituvchi tayinlash, dars kunlari va vaqti, o‘quvchilarni biriktirish va chiqarish.' },
  { path: '/admin/attendance', label: 'Davomat', icon: CalendarCheck, phase: 4, summary: 'Sana va guruh bo‘yicha davomat: keldi, kelmadi, kechikdi; davomat tarixi va oylik hisobot.' },
  { path: '/admin/payments', label: 'To‘lovlar', icon: Wallet, phase: 4, summary: 'To‘lov qabul qilish, qisman to‘lovlar, oylik to‘lov jadvali, qarzdorlar ro‘yxati, kunlik va oylik tushum.' },
  { path: '/admin/applications', label: 'Arizalar', icon: Inbox, phase: 4, summary: 'Saytdan kelgan arizalar: yangi, ko‘rib chiqilayotgan, qabul qilingan va rad etilganlar; arizadan o‘quvchi yaratish.' },
  { path: '/admin/results', label: 'Imtihon natijalari', icon: Award, phase: 5, summary: 'Listening, Reading, Writing, Speaking, umumiy natija va CEFR darajasi; natijalar tarixi.' },
  { path: '/admin/reports', label: 'Hisobotlar', icon: ChartColumn, phase: 6, summary: 'Kunlik, oylik va yillik tushum, davomat, qarzdorlik, kurslar va o‘qituvchilar bo‘yicha hisobotlar; PDF va Excel eksport.' },
  { path: '/admin/notifications', label: 'Bildirishnomalar', icon: Bell, phase: 5, summary: 'Barcha bildirishnomalar ro‘yxati, filtrlash, o‘qilgan va o‘qilmagan holatlar.' },
  { path: '/admin/settings', label: 'Sozlamalar', icon: Settings, phase: 5, summary: 'Markaz nomi, logotip, telefon, manzil, ish vaqti, admin profili va parolni o‘zgartirish.' },
]

/** The nav item a path belongs to, including nested pages (/admin/students/12). */
export const findNavItem = (pathname) => ADMIN_NAV.find((item) => pathname === item.path || pathname.startsWith(`${item.path}/`))
