import { teachersApi } from '../../../services/adminApi.js'
import { useForm } from '../../../hooks/useForm.js'
import { useToast } from '../../../context/ToastContext.jsx'
import { Checkbox, Field, Input, Select, Textarea } from '../../ui/index.js'
import FormModal from './FormModal.jsx'

const EMPTY = { fullName: '', phone: '', specialization: '', experience: '', hiredDate: '', bio: '', status: 'active', isPublic: false }

/** Create or edit a teacher (TZ §8). */
export default function TeacherFormModal({ teacher, onClose, onSaved }) {
  const toast = useToast()
  const form = useForm(
    teacher ? { ...EMPTY, ...teacher, phone: teacher.phone ?? '', hiredDate: teacher.hiredDate ?? '' } : EMPTY,
  )
  const { values, set, errors } = form

  const submit = form.handleSubmit(async (v) => {
    const body = {
      fullName: v.fullName,
      phone: v.phone,
      specialization: v.specialization,
      experience: v.experience,
      hiredDate: v.hiredDate,
      bio: v.bio,
      status: v.status,
      isPublic: v.isPublic,
    }
    const saved = teacher ? await teachersApi.update(teacher.id, body) : await teachersApi.create(body)
    toast.success(teacher ? 'O‘qituvchi ma’lumotlari saqlandi.' : 'O‘qituvchi qo‘shildi.')
    onSaved(saved)
  })

  return (
    <FormModal
      title={teacher ? 'O‘qituvchini tahrirlash' : 'Yangi o‘qituvchi'}
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
    >
      <div className="ui-form-grid">
        <Field label="Ism familiya" required error={errors.fullName} className="is-wide">
          <Input {...form.field('fullName')} maxLength={100} autoComplete="off" />
        </Field>
        <Field label="Telefon raqami" error={errors.phone}>
          <Input {...form.field('phone')} type="tel" inputMode="tel" placeholder="+998 90 123 45 67" />
        </Field>
        <Field label="Mutaxassisligi" error={errors.specialization}>
          <Input {...form.field('specialization')} maxLength={150} placeholder="Masalan: IELTS, CEFR" />
        </Field>
        <Field label="Tajribasi" error={errors.experience} hint="Saytda shundayligicha chiqadi.">
          <Input {...form.field('experience')} maxLength={100} placeholder="Masalan: 8 yil" autoComplete="off" />
        </Field>
        <Field label="Ishga qabul qilingan sana" error={errors.hiredDate}>
          <Input type="date" {...form.field('hiredDate')} />
        </Field>
        <Field label="Holati" error={errors.status}>
          <Select {...form.field('status')}>
            <option value="active">Faol</option>
            <option value="inactive">Nofaol</option>
          </Select>
        </Field>
        <Field label="Qisqacha ma’lumot" error={errors.bio} className="is-wide" hint="Saytda ko‘rsatilsa, shu matn chiqadi.">
          <Textarea {...form.field('bio')} maxLength={2000} rows={3} />
        </Field>
      </div>
      <Checkbox
        id="teacher-public"
        label="Saytda ko‘rsatish"
        hint="Faqat haqiqiy va o‘qituvchi rozi bo‘lgan ma’lumotlarni e’lon qiling."
        checked={values.isPublic}
        onChange={(v) => set('isPublic', v)}
      />
    </FormModal>
  )
}
