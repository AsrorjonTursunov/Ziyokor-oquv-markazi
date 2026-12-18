import { useState } from 'react'
import { newRequestKey, paymentsApi, studentsApi } from '../../../services/adminApi.js'
import { useForm } from '../../../hooks/useForm.js'
import { useToast } from '../../../context/ToastContext.jsx'
import { Balance, Button, Field, Input, MoneyInput, Picker, Select, Textarea } from '../../ui/index.js'
import { formatDate, formatMoney, todayIso } from '../../../utils/format.js'
import { PAYMENT_METHOD } from '../../../utils/labels.js'
import FormModal from './FormModal.jsx'

const studentOption = (s) => (
  <span className="picker-person">
    <span>
      {s.fullName}
      <span className="ui-sub">{s.phone}</span>
    </span>
    <Balance value={s.balance} />
  </span>
)

/**
 * Accept a payment (TZ §12). The request key is created once when the form opens,
 * so a double click or a retry after a network error records the payment once.
 * `student` ({ id, fullName, phone, balance }) fixes the student.
 */
export function PaymentFormModal({ student: fixedStudent, onClose, onSaved }) {
  const toast = useToast()
  const [requestKey] = useState(newRequestKey)
  const [student, setStudent] = useState(fixedStudent ?? null)
  const form = useForm({ amount: '', paidDate: todayIso(), method: 'cash', note: '' })
  const { values, set, errors } = form
  const debt = student?.balance > 0 ? student.balance : 0

  const submit = form.handleSubmit(
    async (v) => {
      const result = await paymentsApi.create({
        studentId: student?.id ?? null,
        amount: v.amount === '' ? null : v.amount,
        paidDate: v.paidDate,
        method: v.method,
        note: v.note,
        idempotencyKey: requestKey,
      })
      const rest = result.balance > 0 ? ` Qolgan qarz: ${formatMoney(result.balance)}.` : ''
      toast.success(result.duplicate ? 'Bu to‘lov avval saqlangan edi, qayta yozilmadi.' : `To‘lov qabul qilindi: ${formatMoney(result.payment.amount)}.${rest}`)
      onSaved(result)
    },
    { validate: () => ({ studentId: student ? undefined : 'O‘quvchini tanlang.' }) },
  )

  return (
    <FormModal
      title="To‘lov qabul qilish"
      description={fixedStudent ? fixedStudent.fullName : 'O‘quvchini tanlang va summani kiriting. Qarz eng eski oydan boshlab yopiladi.'}
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
      submitLabel="To‘lovni saqlash"
    >
      {!fixedStudent && (
        <Field label="O‘quvchi" required error={errors.studentId}>
          <Picker
            value={student}
            onChange={(s) => {
              setStudent(s)
              form.setErrors((e) => ({ ...e, studentId: undefined }))
            }}
            load={(q, o) => studentsApi.options({ q }, o)}
            getLabel={(s) => s.fullName}
            renderOption={studentOption}
          />
        </Field>
      )}
      {student && (
        <div className="payment-debt" aria-live="polite">
          <span>{debt ? 'Joriy qarzdorlik' : student.balance < 0 ? 'Oldindan to‘langan' : 'Qarzi yo‘q'}</span>
          <Balance value={student.balance} />
        </div>
      )}
      <div className="ui-form-grid">
        <Field
          label="Summa"
          required
          error={errors.amount}
          hint={debt && values.amount !== debt ? (
            <button type="button" className="ui-link" onClick={() => set('amount', debt)}>
              To‘liq qarzni kiritish: {formatMoney(debt)}
            </button>
          ) : undefined}
        >
          <MoneyInput value={values.amount} onChange={(amount) => set('amount', amount)} data-autofocus={fixedStudent ? '' : undefined} />
        </Field>
        <Field label="To‘lov sanasi" required error={errors.paidDate}>
          <Input type="date" {...form.field('paidDate')} max={todayIso()} />
        </Field>
        <Field label="To‘lov usuli" required error={errors.method}>
          <Select {...form.field('method')}>
            {Object.entries(PAYMENT_METHOD).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Izoh" error={errors.note}>
        <Textarea {...form.field('note')} rows={2} maxLength={500} placeholder="Masalan: dekabr oyi uchun" />
      </Field>
      {errors.idempotencyKey && <p className="ui-field__error">{errors.idempotencyKey}</p>}
    </FormModal>
  )
}

/** Cancel a payment with a reason (TZ §12); it stays in the history. */
export function CancelPaymentModal({ payment, studentName, onClose, onSaved }) {
  const toast = useToast()
  const form = useForm({ reason: '' })
  const submit = form.handleSubmit(async ({ reason }) => {
    const result = await paymentsApi.cancel(payment.id, reason)
    toast.success('To‘lov bekor qilindi. Qarzdorlik qayta hisoblandi.')
    onSaved(result)
  })
  return (
    <FormModal
      title="To‘lovni bekor qilish"
      description={`${studentName ?? payment.studentName} · ${formatMoney(payment.amount)} · ${formatDate(payment.paidDate)}`}
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
      submitLabel="To‘lovni bekor qilish"
      submitVariant="danger"
      cancelLabel="Yopish"
    >
      <p className="ui-muted">To‘lov o‘chirilmaydi: tarixda “Bekor qilingan” bo‘lib qoladi va summasi qarzdorlikka qaytadi.</p>
      <Field label="Sabab" required error={form.errors.reason}>
        <Textarea {...form.field('reason')} rows={3} maxLength={500} data-autofocus="" placeholder="Masalan: summa noto‘g‘ri kiritilgan" />
      </Field>
    </FormModal>
  )
}

/** "To‘lov" button for a row (keeps the click from opening the row). */
export function PayButton({ onClick, label }) {
  return (
    <Button
      size="sm"
      variant="secondary"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      aria-label={label}
    >
      To‘lov
    </Button>
  )
}
