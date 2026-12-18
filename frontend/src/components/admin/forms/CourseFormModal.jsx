import { coursesApi } from '../../../services/adminApi.js'
import { useForm } from '../../../hooks/useForm.js'
import { useToast } from '../../../context/ToastContext.jsx'
import { Checkbox, Field, Input, MoneyInput, Select, Textarea } from '../../ui/index.js'
import FormModal from './FormModal.jsx'

const EMPTY = { name: '', description: '', monthlyPrice: '', durationMonths: '', status: 'active', isPublic: true }

/** Create or edit a course (TZ §9). */
export default function CourseFormModal({ course, onClose, onSaved }) {
  const toast = useToast()
  const form = useForm(course ? { ...EMPTY, ...course, durationMonths: course.durationMonths ?? '' } : EMPTY)
  const { values, set, errors } = form

  const submit = form.handleSubmit(async (v) => {
    const body = {
      name: v.name,
      description: v.description,
      monthlyPrice: v.monthlyPrice === '' ? null : v.monthlyPrice,
      durationMonths: v.durationMonths === '' ? null : Number(v.durationMonths),
      status: v.status,
      isPublic: v.isPublic,
    }
    const saved = course ? await coursesApi.update(course.id, body) : await coursesApi.create(body)
    toast.success(course ? 'Kurs saqlandi.' : 'Kurs qo‘shildi.')
    onSaved(saved)
  })

  return (
    <FormModal
      title={course ? 'Kursni tahrirlash' : 'Yangi kurs'}
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
    >
      <Field label="Kurs nomi" required error={errors.name}>
        <Input {...form.field('name')} maxLength={100} placeholder="Masalan: Ingliz tili (CEFR)" />
      </Field>
      <Field label="Tavsifi" error={errors.description}>
        <Textarea {...form.field('description')} maxLength={2000} rows={3} />
      </Field>
      <div className="ui-form-grid">
        <Field label="Oylik narxi" required error={errors.monthlyPrice} hint="Yangi biriktirilgan o‘quvchilarga qo‘llanadi">
          <MoneyInput value={values.monthlyPrice} onChange={(v) => set('monthlyPrice', v)} />
        </Field>
        <Field label="Davomiyligi (oy)" error={errors.durationMonths}>
          <Input type="number" inputMode="numeric" min={1} max={120} {...form.field('durationMonths')} />
        </Field>
        <Field label="Holati" error={errors.status}>
          <Select {...form.field('status')}>
            <option value="active">Faol</option>
            <option value="inactive">Nofaol</option>
          </Select>
        </Field>
      </div>
      <Checkbox
        id="course-public"
        label="Saytda ko‘rsatish"
        hint="Kurs ommaviy saytdagi “Kurslar” bo‘limida chiqadi."
        checked={values.isPublic}
        onChange={(v) => set('isPublic', v)}
      />
    </FormModal>
  )
}
