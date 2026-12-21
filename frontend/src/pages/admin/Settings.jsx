import { useState } from 'react'
import { Link } from 'react-router'
import { Building2, Eye, EyeOff, ImageIcon, KeyRound, MessageSquareQuote, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { profileApi, settingsApi, testimonialsApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useForm } from '../../hooks/useForm.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import {
  Alert, Badge, Button, Card, Checkbox, EmptyState, ErrorState, Field, ImageField, Input, PageHeader, PasswordInput, Skeleton, TabPanel, Tabs, Textarea,
} from '../../components/ui/index.js'
import FormModal from '../../components/admin/forms/FormModal.jsx'
import { formatDateTime } from '../../utils/format.js'
import { DEFAULT_WISDOM } from '../../utils/site.js'

const DEFAULTS = { tab: 'center' }
const CENTER_FIELDS = ['name', 'phone', 'phone2', 'address', 'landmark', 'mapQuery', 'hours', 'email', 'telegram', 'instagram', 'about', 'approach', 'mission', 'wisdom']
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Sozlamalar' }]
const TABS = [
  { value: 'center', label: 'Markaz' },
  { value: 'site', label: 'Sayt kontenti' },
  { value: 'profile', label: 'Profil' },
  { value: 'security', label: 'Xavfsizlik' },
  { value: 'system', label: 'Tizim' },
]

/** /admin/settings — centre details, website content, profile, password, system (TZ §17). */
export default function Settings() {
  useDocumentTitle('Sozlamalar')
  const [params, setParams] = useListParams(DEFAULTS)
  const settings = useApi((o) => settingsApi.get(o))
  const tab = TABS.some((t) => t.value === params.tab) ? params.tab : 'center'
  const needsSettings = tab === 'center' || tab === 'system'

  return (
    <>
      <PageHeader breadcrumbs={BREADCRUMBS} title="Sozlamalar" description="Markaz ma’lumotlari, saytdagi kontent, profil va tizim sozlamalari." />
      <Card>
        <Tabs label="Sozlamalar bo‘limlari" value={tab} onChange={(value) => setParams({ tab: value })} tabs={TABS} />
        <TabPanel value={tab}>
          {needsSettings && settings.error && !settings.data ? (
            <ErrorState message={settings.error} onRetry={settings.reload} />
          ) : needsSettings && !settings.data ? (
            <Skeleton height={240} />
          ) : tab === 'center' ? (
            <CenterTab center={settings.data.center} onChange={(center) => settings.setData((d) => ({ ...d, center }))} />
          ) : tab === 'system' ? (
            <SystemTab system={settings.data.system} onChange={(system) => settings.setData((d) => ({ ...d, system }))} />
          ) : tab === 'site' ? (
            <SiteTab />
          ) : tab === 'profile' ? (
            <ProfileTab />
          ) : (
            <SecurityTab />
          )}
        </TabPanel>
      </Card>
    </>
  )
}

// ── Centre ───────────────────────────────────────────────────────────────────

function CenterTab({ center, onChange }) {
  const toast = useToast()
  const form = useForm({ ...center, phone: center.phone || '+998', phone2: center.phone2 || '' })
  const { errors } = form

  const submit = form.handleSubmit(async (v) => {
    const body = Object.fromEntries(CENTER_FIELDS.map((f) => [f, v[f] ?? '']))
    const saved = await settingsApi.updateCenter({ ...body, phone: v.phone === '+998' ? '' : v.phone })
    onChange(saved)
    form.reset({ ...saved, phone: saved.phone || '+998', phone2: saved.phone2 || '' })
    toast.success('Markaz ma’lumotlari saqlandi. Saytda darhol ko‘rinadi.')
  })

  return (
    <div className="settings-section">
      <ImageField
        label="Logotip"
        hint="PNG, JPG yoki WEBP. Saytda va hujjatlarda ishlatiladi."
        shape="logo"
        maxSize={512}
        value={center.logoUrl}
        placeholder={Building2}
        onUpload={async (image) => {
          onChange(await settingsApi.uploadLogo(image))
          toast.success('Logotip yangilandi.')
        }}
        onRemove={async () => {
          onChange(await settingsApi.removeLogo())
          toast.success('Logotip o‘chirildi.')
        }}
      />
      <ImageField
        label="Markaz surati"
        hint="Bino yoki interyerning haqiqiy, keng (yotiq) surati. Saytning bosh qismida yashil parda ostida fon bo‘lib turadi; yuklanmasa, fon naqshli bo‘ladi."
        shape="wide"
        maxSize={1600}
        value={center.photoUrl}
        placeholder={ImageIcon}
        onUpload={async (image) => {
          onChange(await settingsApi.uploadPhoto(image))
          toast.success('Markaz surati yangilandi. Saytda darhol ko‘rinadi.')
        }}
        onRemove={async () => {
          onChange(await settingsApi.removePhoto())
          toast.success('Markaz surati o‘chirildi.')
        }}
      />
      <form className="ui-form" onSubmit={submit} noValidate>
        {form.error && <Alert>{form.error}</Alert>}
        <p className="ui-muted">Faqat haqiqiy ma’lumot kiriting: bo‘sh qoldirilgan maydonlar saytda ko‘rsatilmaydi.</p>
        <div className="ui-form-grid">
          <Field label="Markaz nomi" required error={errors.name}>
            <Input {...form.field('name')} maxLength={100} />
          </Field>
          <Field label="Ish vaqti" error={errors.hours} hint="Masalan: Du–Sh, 09:00–20:00">
            <Input {...form.field('hours')} maxLength={200} />
          </Field>
          <Field label="Telefon raqami" error={errors.phone}>
            <Input {...form.field('phone')} type="tel" inputMode="tel" placeholder="+998 90 123 45 67" />
          </Field>
          <Field label="Qo‘shimcha telefon" error={errors.phone2}>
            <Input {...form.field('phone2')} type="tel" inputMode="tel" placeholder="+998 90 123 45 67" />
          </Field>
          <Field label="Manzil" error={errors.address}>
            <Input {...form.field('address')} maxLength={300} />
          </Field>
          <Field label="Mo‘ljal" error={errors.landmark}>
            <Input {...form.field('landmark')} maxLength={200} />
          </Field>
          <Field
            label="Xaritadagi joy"
            error={errors.mapQuery}
            hint="Ixtiyoriy. Google xaritada “Ulashish → Xaritani joylashtirish” kodini yoki havolani shu yerga qo‘ying: joy o‘zi aniqlanadi. Koordinata ham bo‘ladi (masalan: 40.542545, 71.060149). Bo‘sh qolsa, xarita manzil bo‘yicha ochiladi."
          >
            <Input {...form.field('mapQuery')} maxLength={3000} autoComplete="off" />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input {...form.field('email')} type="email" maxLength={100} />
          </Field>
          <Field label="Telegram" error={errors.telegram} hint="@username yoki https://t.me/… havola">
            <Input {...form.field('telegram')} maxLength={200} />
          </Field>
          <Field label="Instagram" error={errors.instagram} hint="@username yoki https://instagram.com/… havola">
            <Input {...form.field('instagram')} maxLength={200} />
          </Field>
        </div>
        <Field label="Markaz haqida" error={errors.about} hint="Saytdagi “Biz haqimizda” bo‘limining asosiy matni. Xatboshilarni bo‘sh qator bilan ajrating.">
          <Textarea {...form.field('about')} rows={4} maxLength={2000} />
        </Field>
        <div className="ui-form-grid">
          <Field label="Ta’lim yondashuvi" error={errors.approach} hint="Darslar qanday o‘tiladi. Bo‘sh qolsa, saytda ko‘rsatilmaydi.">
            <Textarea {...form.field('approach')} rows={4} maxLength={1500} />
          </Field>
          <Field label="Maqsad va qadriyatlar" error={errors.mission} hint="Markazning maqsadi va qadriyatlari. Bo‘sh qolsa, saytda ko‘rsatilmaydi.">
            <Textarea {...form.field('mission')} rows={4} maxLength={1500} />
          </Field>
        </div>
        <Field
          label="Hikmatli so‘z"
          error={errors.wisdom}
          hint={`Ariza yuborilgach saytda oltin harflarda chiqadi. Har qatorga bitta hikmat yozing (ko‘pi bilan 10 ta, har biri 120 belgigacha): har safar biri tasodifiy tanlanadi. Bo‘sh qolsa: “${DEFAULT_WISDOM}”`}
        >
          <Textarea {...form.field('wisdom')} rows={3} maxLength={1300} placeholder={DEFAULT_WISDOM} />
        </Field>
        <div className="settings-actions">
          <Button type="submit" icon={Save} loading={form.submitting}>Saqlash</Button>
        </div>
      </form>
    </div>
  )
}

// ── Website content ──────────────────────────────────────────────────────────

function SiteTab() {
  const toast = useToast()
  const confirm = useConfirm()
  const { data, loading, error, reload } = useApi((o) => testimonialsApi.list(o))
  const [editing, setEditing] = useState(null)

  const remove = async (t) => {
    const ok = await confirm({ title: 'Fikr o‘chirilsinmi?', message: `${t.authorName}: “${t.text.slice(0, 80)}…”`, confirmLabel: 'O‘chirish', tone: 'danger' })
    if (!ok) return
    try {
      await testimonialsApi.remove(t.id)
      toast.success('Fikr o‘chirildi.')
      reload({ silent: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="settings-section">
      <Alert tone="info">
        Saytdagi kurslar, o‘qituvchilar va natijalar shu bo‘limlarning o‘zida “Saytda ko‘rsatish” belgisi bilan boshqariladi:{' '}
        <Link className="ui-link" to="/admin/courses">Kurslar</Link>, <Link className="ui-link" to="/admin/teachers">O‘qituvchilar</Link>,{' '}
        <Link className="ui-link" to="/admin/results">Imtihon natijalari</Link>.
      </Alert>
      <div className="settings-head">
        <h3 className="section-title">Ota-onalar va o‘quvchilar fikrlari</h3>
        <Button size="sm" icon={Plus} onClick={() => setEditing({})}>Fikr qo‘shish</Button>
      </div>
      {error && !data ? (
        <ErrorState message={error} onRetry={reload} compact />
      ) : loading && !data ? (
        <Skeleton height={120} />
      ) : data.length === 0 ? (
        <EmptyState compact icon={MessageSquareQuote} title="Hali fikr qo‘shilmagan" description="Faqat haqiqiy, muallif roziligi bilan olingan fikrlarni kiriting." />
      ) : (
        <ul className="testimonial-list">
          {data.map((t) => (
            <li key={t.id}>
              <blockquote>“{t.text}”</blockquote>
              <p className="testimonial-list__author">
                <strong>{t.authorName}</strong>
                {t.authorRole && <span className="ui-muted"> · {t.authorRole}</span>}
                {t.isPublished ? <Badge tone="success">Saytda</Badge> : <Badge>Qoralama</Badge>}
              </p>
              <span className="ui-row-actions">
                <Button size="sm" variant="ghost" icon={Pencil} aria-label={`${t.authorName}: tahrirlash`} title="Tahrirlash" onClick={() => setEditing(t)} />
                <Button size="sm" variant="ghost" icon={Trash2} aria-label={`${t.authorName}: o‘chirish`} title="O‘chirish" onClick={() => remove(t)} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <TestimonialFormModal
          testimonial={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload({ silent: true })
          }}
        />
      )}
    </div>
  )
}

function TestimonialFormModal({ testimonial, onClose, onSaved }) {
  const toast = useToast()
  const form = useForm({
    authorName: testimonial?.authorName ?? '',
    authorRole: testimonial?.authorRole ?? '',
    text: testimonial?.text ?? '',
    isPublished: testimonial?.isPublished ?? false,
    sortOrder: testimonial?.sortOrder ?? 0,
  })
  const submit = form.handleSubmit(async (v) => {
    const body = { ...v, sortOrder: Number(v.sortOrder) || 0 }
    if (testimonial) await testimonialsApi.update(testimonial.id, body)
    else await testimonialsApi.create(body)
    toast.success('Fikr saqlandi.')
    onSaved()
  })
  return (
    <FormModal title={testimonial ? 'Fikrni tahrirlash' : 'Fikr qo‘shish'} onClose={onClose} onSubmit={submit} submitting={form.submitting} error={form.error}>
      <div className="ui-form-grid">
        <Field label="Muallif" required error={form.errors.authorName}>
          <Input {...form.field('authorName')} maxLength={100} />
        </Field>
        <Field label="Kim" error={form.errors.authorRole} hint="Masalan: ota-ona, IELTS bitiruvchisi">
          <Input {...form.field('authorRole')} maxLength={100} />
        </Field>
      </div>
      <Field label="Fikr matni" required error={form.errors.text}>
        <Textarea {...form.field('text')} rows={4} maxLength={1000} />
      </Field>
      <Field label="Tartib raqami" error={form.errors.sortOrder} hint="Kichik raqam saytda oldinroq chiqadi.">
        <Input {...form.field('sortOrder')} type="number" min={0} max={999} />
      </Field>
      <Checkbox id="testimonial-published" label="Saytda ko‘rsatish" hint="Muallifning roziligi bo‘lsa belgilang." checked={form.values.isPublished} onChange={(v) => form.set('isPublished', v)} />
    </FormModal>
  )
}

// ── Profile ──────────────────────────────────────────────────────────────────

function ProfileTab() {
  const { admin, updateAdmin } = useAuth()
  const toast = useToast()
  const form = useForm({ fullName: admin.fullName ?? '', username: admin.username, currentPassword: '' })
  const loginChanged = form.values.username.trim() !== admin.username

  const submit = form.handleSubmit(async (v) => {
    const saved = await profileApi.update({ fullName: v.fullName, username: v.username, currentPassword: loginChanged ? v.currentPassword : '' })
    updateAdmin(saved)
    form.reset({ fullName: saved.fullName, username: saved.username, currentPassword: '' })
    toast.success(loginChanged ? 'Profil saqlandi. Keyingi kirishda yangi loginni ishlating.' : 'Profil saqlandi.')
  })

  return (
    <form className="ui-form settings-section settings-narrow" onSubmit={submit} noValidate>
      {form.error && <Alert>{form.error}</Alert>}
      <Field label="Ism familiya" required error={form.errors.fullName}>
        <Input {...form.field('fullName')} maxLength={100} autoComplete="name" />
      </Field>
      <Field label="Login" required error={form.errors.username} hint="Lotin harflari, raqamlar, nuqta, chiziqcha: 3–32 belgi.">
        <Input {...form.field('username')} maxLength={32} autoComplete="username" autoCapitalize="none" spellCheck={false} />
      </Field>
      {loginChanged && (
        <Field label="Joriy parol" required error={form.errors.currentPassword} hint="Loginni o‘zgartirish uchun parolingizni tasdiqlang.">
          <PasswordInput {...form.field('currentPassword')} autoComplete="current-password" />
        </Field>
      )}
      {admin.lastLoginAt && <p className="ui-muted">Oxirgi kirish: {formatDateTime(admin.lastLoginAt)}</p>}
      <div className="settings-actions">
        <Button type="submit" icon={Save} loading={form.submitting}>Saqlash</Button>
      </div>
    </form>
  )
}

// ── Password ─────────────────────────────────────────────────────────────────

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' }

function SecurityTab() {
  const toast = useToast()
  const [show, setShow] = useState(false)
  const form = useForm(EMPTY_PASSWORDS)
  const submit = form.handleSubmit(
    async (v) => {
      await profileApi.changePassword(v)
      form.reset(EMPTY_PASSWORDS)
      toast.success('Parol o‘zgartirildi. Boshqa qurilmalardagi sessiyalar yopildi.')
    },
    { validate: (v) => ({ confirmPassword: v.confirmPassword && v.confirmPassword !== v.newPassword ? 'Parollar bir xil emas.' : undefined }) },
  )
  const type = show ? 'text' : 'password'

  return (
    <form className="ui-form settings-section settings-narrow" onSubmit={submit} noValidate>
      {form.error && <Alert>{form.error}</Alert>}
      <p className="ui-muted">
        Kamida 10 belgi; parol ichida login bo‘lmasin, juda oddiy parollar qabul qilinmaydi. Parol o‘zgargach, boshqa qurilmalardagi barcha sessiyalar yopiladi.
      </p>
      <Field label="Joriy parol" required error={form.errors.currentPassword}>
        <Input {...form.field('currentPassword')} type={type} autoComplete="current-password" />
      </Field>
      <Field label="Yangi parol" required error={form.errors.newPassword}>
        <Input {...form.field('newPassword')} type={type} autoComplete="new-password" />
      </Field>
      <Field label="Yangi parolni takrorlang" required error={form.errors.confirmPassword}>
        <Input {...form.field('confirmPassword')} type={type} autoComplete="new-password" />
      </Field>
      <div className="settings-actions">
        <Button variant="ghost" icon={show ? EyeOff : Eye} onClick={() => setShow((s) => !s)}>
          {show ? 'Parollarni yashirish' : 'Parollarni ko‘rsatish'}
        </Button>
        <Button type="submit" icon={KeyRound} loading={form.submitting}>Parolni o‘zgartirish</Button>
      </div>
    </form>
  )
}

// ── System ───────────────────────────────────────────────────────────────────

function SystemTab({ system, onChange }) {
  const toast = useToast()
  const form = useForm({ dueDay: String(system.dueDay), reminderDaysBefore: String(system.reminderDaysBefore), showStats: system.showStats })
  const submit = form.handleSubmit(async (v) => {
    const saved = await settingsApi.updateSystem({
      dueDay: Number(v.dueDay),
      reminderDaysBefore: Number(v.reminderDaysBefore),
      showStats: v.showStats,
    })
    onChange(saved)
    toast.success('Tizim sozlamalari saqlandi.')
  })
  return (
    <form className="ui-form settings-section settings-narrow" onSubmit={submit} noValidate>
      {form.error && <Alert>{form.error}</Alert>}
      <h3 className="section-title">To‘lov eslatmalari</h3>
      <div className="ui-form-grid">
        <Field label="To‘lov muddati (oyning kuni)" required error={form.errors.dueDay} hint="Oylik to‘lov shu kungacha qilinadi (1–28).">
          <Input {...form.field('dueDay')} type="number" min={1} max={28} />
        </Field>
        <Field label="Necha kun oldin eslatish" required error={form.errors.reminderDaysBefore} hint="0 — oldindan eslatilmaydi.">
          <Input {...form.field('reminderDaysBefore')} type="number" min={0} max={10} />
        </Field>
      </div>
      <p className="ui-muted">
        Muddatdan oldin “To‘lov muddati yaqinlashmoqda”, muddat o‘tgach esa “Qarzdorlik” bildirishnomasi chiqadi — har oyda bir martadan.
      </p>
      <h3 className="section-title">Sayt</h3>
      <Checkbox
        id="system-stats"
        label="Saytda markaz statistikasini ko‘rsatish"
        hint="Faol o‘quvchilar, o‘qituvchilar, kurslar va guruhlar soni bazadan avtomatik olinadi."
        checked={form.values.showStats}
        onChange={(v) => form.set('showStats', v)}
      />
      <div className="settings-actions">
        <Button type="submit" icon={Save} loading={form.submitting}>Saqlash</Button>
      </div>
    </form>
  )
}
