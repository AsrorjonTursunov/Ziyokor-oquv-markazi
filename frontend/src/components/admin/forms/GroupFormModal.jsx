import { coursesApi, groupsApi, teachersApi } from '../../../services/adminApi.js'
import { useApi } from '../../../hooks/useApi.js'
import { useForm } from '../../../hooks/useForm.js'
import { useToast } from '../../../context/ToastContext.jsx'
import { Field, Input, Select, WeekdayPicker } from '../../ui/index.js'
import { formatMoney } from '../../../utils/format.js'
import FormModal from './FormModal.jsx'

const EMPTY = {
  name: '', courseId: '', teacherId: '', lessonDays: [], startTime: '', endTime: '',
  room: '', capacity: '', startDate: '', status: 'active',
}

/** Create or edit a group (TZ §10). `defaults` pre-fills a new group (e.g. its course). */
export default function GroupFormModal({ group, defaults, onClose, onSaved }) {
  const toast = useToast()
  const courses = useApi((o) => coursesApi.options({}, o))
  const teachers = useApi((o) => teachersApi.options({}, o))
  const form = useForm(
    group
      ? { ...EMPTY, ...group, teacherId: group.teacherId ?? '', capacity: group.capacity ?? '', startDate: group.startDate ?? '' }
      : { ...EMPTY, ...defaults },
  )
  const { values, set, errors } = form

  const submit = form.handleSubmit(async (v) => {
    const body = {
      name: v.name,
      courseId: v.courseId === '' ? null : Number(v.courseId),
      teacherId: v.teacherId === '' ? null : Number(v.teacherId),
      lessonDays: v.lessonDays,
      startTime: v.startTime,
      endTime: v.endTime,
      room: v.room,
      capacity: v.capacity === '' ? null : Number(v.capacity),
      startDate: v.startDate,
      status: v.status,
    }
    const saved = group ? await groupsApi.update(group.id, body) : await groupsApi.create(body)
    toast.success(group ? 'Guruh saqlandi.' : 'Guruh yaratildi.')
    onSaved(saved)
  })

  const courseLocked = Boolean(group && (group.members?.length || group.formerMembers?.length))
  const activeOrCurrent = (list, current) => (list ?? []).filter((item) => item.status === 'active' || item.id === current)

  return (
    <FormModal
      title={group ? 'Guruhni tahrirlash' : 'Yangi guruh'}
      size="lg"
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
    >
      <div className="ui-form-grid">
        <Field label="Guruh nomi" required error={errors.name}>
          <Input {...form.field('name')} maxLength={100} placeholder="Masalan: IELTS-1 (kechki)" />
        </Field>
        <Field
          label="Kurs"
          required
          error={errors.courseId || courses.error}
          hint={courseLocked ? 'Guruhda o‘quvchilar tarixi bor, kursni o‘zgartirib bo‘lmaydi.' : undefined}
        >
          <Select {...form.field('courseId')} disabled={courseLocked || courses.loading}>
            <option value="">{courses.loading ? 'Yuklanmoqda…' : 'Kursni tanlang'}</option>
            {activeOrCurrent(courses.data, Number(values.courseId)).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {formatMoney(c.monthlyPrice)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="O‘qituvchi" error={errors.teacherId || teachers.error}>
          <Select {...form.field('teacherId')} disabled={teachers.loading}>
            <option value="">Tayinlanmagan</option>
            {activeOrCurrent(teachers.data, Number(values.teacherId)).map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
                {t.specialization ? ` — ${t.specialization}` : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Holati" error={errors.status} hint={values.status === 'paused' ? 'To‘xtatilgan guruh o‘quvchilariga yangi oy uchun to‘lov hisoblanmaydi.' : values.status === 'finished' ? 'Tugagan guruhdagi barcha o‘quvchilar guruhdan chiqariladi.' : undefined}>
          <Select {...form.field('status')}>
            <option value="active">Faol</option>
            <option value="paused">To‘xtatilgan</option>
            <option value="finished">Tugagan</option>
          </Select>
        </Field>
        <Field label="Dars kunlari" required error={errors.lessonDays} className="is-wide">
          <WeekdayPicker value={values.lessonDays} onChange={(days) => set('lessonDays', days)} />
        </Field>
        <Field label="Dars boshlanish vaqti" required error={errors.startTime}>
          <Input type="time" {...form.field('startTime')} />
        </Field>
        <Field label="Dars tugash vaqti" required error={errors.endTime}>
          <Input type="time" {...form.field('endTime')} />
        </Field>
        <Field label="Xona" error={errors.room}>
          <Input {...form.field('room')} maxLength={50} placeholder="Masalan: 2-xona" />
        </Field>
        <Field label="Sig‘imi (nafar)" error={errors.capacity} hint="Bo‘sh qoldirilsa, cheklanmaydi">
          <Input type="number" inputMode="numeric" min={1} max={500} {...form.field('capacity')} />
        </Field>
        <Field label="Boshlanish sanasi" error={errors.startDate}>
          <Input type="date" {...form.field('startDate')} />
        </Field>
      </div>
    </FormModal>
  )
}
