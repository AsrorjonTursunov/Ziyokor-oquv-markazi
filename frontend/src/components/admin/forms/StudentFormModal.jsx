import { groupsApi, studentsApi } from '../../../services/adminApi.js'
import { useApi } from '../../../hooks/useApi.js'
import { useForm } from '../../../hooks/useForm.js'
import { useToast } from '../../../context/ToastContext.jsx'
import { Checkbox, Field, Input, Textarea } from '../../ui/index.js'
import { todayIso } from '../../../utils/format.js'
import { EMPTY_ENROLLMENT, termsBody } from './enrollmentHelpers.js'
import EnrollmentFields from './EnrollmentFields.jsx'
import FormModal from './FormModal.jsx'

const EMPTY = { fullName: '', phone: '+998', parentName: '', parentPhone: '', birthDate: '', enrolledDate: '', notes: '' }

/**
 * Create or edit a student (TZ §7). A new student can be put into a group in the
 * same step; `application` pre-fills the form from a website application.
 */
export default function StudentFormModal({ student, application, onClose, onSaved }) {
  const toast = useToast()
  const creating = !student
  const form = useForm(
    student
      ? { ...EMPTY, ...student, parentPhone: student.parentPhone ?? '', birthDate: student.birthDate ?? '' }
      : {
          ...EMPTY,
          ...EMPTY_ENROLLMENT,
          fullName: application?.name ?? '',
          phone: application?.phone ?? '+998',
          notes: application?.note ?? '',
          enrolledDate: todayIso(),
          courseId: application?.courseId ? String(application.courseId) : '',
          enroll: Boolean(application?.courseId),
        },
  )
  const groups = useApi((o) => (creating ? groupsApi.options({}, o) : Promise.resolve([])), [creating])
  const { values, set, errors } = form

  const submit = form.handleSubmit(async (v) => {
    const body = {
      fullName: v.fullName,
      phone: v.phone,
      parentName: v.parentName,
      parentPhone: v.parentPhone,
      birthDate: v.birthDate,
      enrolledDate: v.enrolledDate,
      notes: v.notes,
    }
    if (creating) {
      if (application) body.applicationId = application.id
      if (v.enroll) {
        body.enrollment = { groupId: v.groupId === '' ? null : Number(v.groupId), joinedDate: v.joinedDate, ...termsBody(v) }
      }
    }
    const saved = creating ? await studentsApi.create(body) : await studentsApi.update(student.id, body)
    toast.success(creating ? 'O‘quvchi qo‘shildi.' : 'O‘quvchi ma’lumotlari saqlandi.')
    onSaved(saved)
  })

  return (
    <FormModal
      title={creating ? (application ? 'Arizadan o‘quvchi yaratish' : 'Yangi o‘quvchi') : 'O‘quvchini tahrirlash'}
      description={application ? `${application.name} arizasi asosida. Saqlangach ariza “Qabul qilindi” holatiga o‘tadi.` : undefined}
      size="lg"
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
    >
      <div className="ui-form-grid">
        <Field label="Ism familiya" required error={errors.fullName}>
          <Input {...form.field('fullName')} maxLength={100} autoComplete="off" />
        </Field>
        <Field label="Telefon raqami" required error={errors.phone}>
          <Input {...form.field('phone')} type="tel" inputMode="tel" placeholder="+998 90 123 45 67" />
        </Field>
        <Field label="Ota-onasining ismi" error={errors.parentName}>
          <Input {...form.field('parentName')} maxLength={100} autoComplete="off" />
        </Field>
        <Field label="Ota-onasining telefoni" error={errors.parentPhone}>
          <Input {...form.field('parentPhone')} type="tel" inputMode="tel" placeholder="+998 90 123 45 67" />
        </Field>
        <Field label="Tug‘ilgan sana" error={errors.birthDate}>
          <Input type="date" {...form.field('birthDate')} />
        </Field>
        <Field label="Ro‘yxatdan o‘tgan sana" required error={errors.enrolledDate}>
          <Input type="date" {...form.field('enrolledDate')} />
        </Field>
        <Field label="Izoh" error={errors.notes} className="is-wide">
          <Textarea {...form.field('notes')} maxLength={2000} rows={2} />
        </Field>
      </div>

      {creating && (
        <section className="ui-form-section" aria-label="Guruhga biriktirish">
          <Checkbox
            id="student-enroll"
            label="Hozir guruhga biriktirish"
            hint="Kurs, guruh, oylik to‘lov va shaxsiy chegirma. Keyinroq profil sahifasidan ham qo‘shish mumkin."
            checked={values.enroll}
            onChange={(v) => set('enroll', v)}
          />
          {values.enroll && (
            <EnrollmentFields
              values={values}
              set={set}
              errors={errors}
              errorPrefix="enrollment."
              groups={groups.data ?? []}
              loading={groups.loading}
            />
          )}
        </section>
      )}
    </FormModal>
  )
}
