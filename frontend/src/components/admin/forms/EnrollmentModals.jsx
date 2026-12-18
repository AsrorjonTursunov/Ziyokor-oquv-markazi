import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { enrollmentsApi, groupsApi, studentsApi } from '../../../services/adminApi.js'
import { useApi } from '../../../hooks/useApi.js'
import { useForm } from '../../../hooks/useForm.js'
import { useToast } from '../../../context/ToastContext.jsx'
import { useConfirm } from '../../../context/ConfirmContext.jsx'
import { getErrorMessage } from '../../../services/http.js'
import { Button, Field, Input, Picker } from '../../ui/index.js'
import { formatDate, todayIso } from '../../../utils/format.js'
import DiscountFields from './DiscountFields.jsx'
import EnrollmentFields from './EnrollmentFields.jsx'
import { EMPTY_ENROLLMENT, suggestedJoinDate, termsBody } from './enrollmentHelpers.js'
import FormModal from './FormModal.jsx'

/**
 * Adds a student to a group (TZ §7, §10). Opened from a group page (`group` given:
 * choose the student) or from a student profile (`student` given: choose the group).
 */
export function EnrollModal({ group, student, excludeGroupIds = [], onClose, onSaved }) {
  const toast = useToast()
  const [picked, setPicked] = useState(null)
  const groups = useApi((o) => (group ? Promise.resolve([]) : groupsApi.options({}, o)), [Boolean(group)])
  const form = useForm(
    group
      ? { ...EMPTY_ENROLLMENT, groupId: String(group.id), joinedDate: suggestedJoinDate(group), monthlyFee: group.coursePrice }
      : EMPTY_ENROLLMENT,
  )
  const { values, set, errors } = form

  const submit = form.handleSubmit(
    async (v) => {
      const groupId = group ? group.id : Number(v.groupId)
      const studentId = student ? student.id : picked.id
      const enrollment = await groupsApi.enroll(groupId, { studentId, joinedDate: v.joinedDate, ...termsBody(v) })
      toast.success('O‘quvchi guruhga qo‘shildi.')
      onSaved(enrollment)
    },
    {
      validate: (v) => ({
        studentId: !student && !picked ? 'O‘quvchini tanlang.' : undefined,
        groupId: !group && !v.groupId ? 'Guruhni tanlang.' : undefined,
      }),
    },
  )

  return (
    <FormModal
      title="Guruhga qo‘shish"
      description={group ? `“${group.name}” guruhi · ${group.courseName}` : student ? student.fullName : undefined}
      size="lg"
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
      submitLabel="Qo‘shish"
    >
      {group ? (
        <>
          <Field label="O‘quvchi" required error={errors.studentId} hint="Faqat faol o‘quvchilar guruhga qo‘shiladi">
            <Picker
              value={picked}
              onChange={(s) => {
                setPicked(s)
                form.setErrors((e) => ({ ...e, studentId: undefined }))
              }}
              load={(q, opts) => studentsApi.options({ q, status: 'active', excludeGroupId: group.id }, opts)}
              getLabel={(s) => s.fullName}
              renderOption={(s) => (
                <>
                  {s.fullName}
                  <small>{s.phone}</small>
                </>
              )}
            />
          </Field>
          <div className="ui-form-grid">
            <Field label="Guruhga qo‘shilgan sana" required error={errors.joinedDate} hint="Shu oy uchun to‘lov to‘liq hisoblanadi">
              <Input type="date" {...form.field('joinedDate')} />
            </Field>
          </div>
          <DiscountFields values={values} set={set} errors={errors} />
        </>
      ) : (
        <EnrollmentFields
          values={values}
          set={set}
          errors={errors}
          groups={groups.data ?? []}
          loading={groups.loading}
          excludeGroupIds={excludeGroupIds}
        />
      )}
    </FormModal>
  )
}

/** Changes the monthly fee and discount of an enrollment (from the current month on). */
export function EnrollmentTermsModal({ enrollment, title, onClose, onSaved }) {
  const toast = useToast()
  const form = useForm({
    monthlyFee: enrollment.monthlyFee,
    discountType: enrollment.discountType,
    discountValue: enrollment.discountType === 'none' ? '' : enrollment.discountValue,
  })

  const submit = form.handleSubmit(async (v) => {
    const saved = await enrollmentsApi.updateTerms(enrollment.id, termsBody(v))
    toast.success('To‘lov shartlari saqlandi.')
    onSaved(saved)
  })

  return (
    <FormModal
      title="To‘lov shartlari"
      description={`${title}. O‘zgarish joriy oydan boshlab qo‘llanadi; o‘tgan oylar o‘zgarmaydi.`}
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
    >
      <DiscountFields values={form.values} set={form.set} errors={form.errors} />
    </FormModal>
  )
}

/**
 * Removes a student from a group (TZ §10) on a chosen date. An enrollment entered
 * by mistake can instead be deleted together with the charges it created.
 */
export function LeaveGroupModal({ enrollment, studentName, groupName, onClose, onSaved }) {
  const toast = useToast()
  const confirm = useConfirm()
  const [deleting, setDeleting] = useState(false)
  const form = useForm({ leftDate: todayIso() })

  const submit = form.handleSubmit(async (v) => {
    const saved = await enrollmentsApi.leave(enrollment.id, v.leftDate)
    toast.success(`${studentName} guruhdan chiqarildi.`)
    onSaved(saved)
  })

  const removeMistake = async () => {
    const ok = await confirm({
      title: 'Biriktirish o‘chirilsinmi?',
      message: `${studentName} “${groupName}” guruhiga xato qo‘shilgan bo‘lsa, biriktirish va u yaratgan oylik hisoblar o‘chiriladi. Davomat yozilgan bo‘lsa, o‘chirib bo‘lmaydi.`,
      confirmLabel: 'O‘chirish',
      tone: 'danger',
    })
    if (!ok) return
    setDeleting(true)
    try {
      await enrollmentsApi.remove(enrollment.id)
      toast.success('Biriktirish o‘chirildi.')
      onSaved(null)
    } catch (error) {
      form.setError(getErrorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <FormModal
      title="Guruhdan chiqarish"
      description={`${studentName} · “${groupName}” guruhi (${formatDate(enrollment.joinedDate)} dan beri)`}
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting || deleting}
      error={form.error}
      submitLabel="Guruhdan chiqarish"
      extraActions={
        <Button variant="ghost" icon={Trash2} onClick={removeMistake} loading={deleting} disabled={form.submitting}>
          Xato qo‘shilgan
        </Button>
      }
    >
      <Field
        label="Guruhdan chiqqan sana"
        required
        error={form.errors.leftDate}
        hint="Chiqqan oyi hisoblanadi; keyingi oylar uchun to‘lov hisoblanmaydi."
      >
        <Input type="date" {...form.field('leftDate')} min={enrollment.joinedDate} />
      </Field>
    </FormModal>
  )
}
