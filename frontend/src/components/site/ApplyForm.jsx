import { useRef, useState } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle, Send } from 'lucide-react'
import { sendApplication } from '../../services/api.js'
import { PHONE_PREFIX, apiPhone, formatPhoneInput, nameError, phoneError, sendErrorMessage, serverFieldErrors } from '../../utils/application.js'
import { CONSULTATION } from '../../utils/site.js'

const blank = { name: '', phone: PHONE_PREFIX, note: '' }
const NOTE_MAX = 500

/** Same rules as the API (backend/validators/applications.js), checked before sending. */
function validate(form, course) {
  const errors = { name: nameError(form.name), phone: phoneError(form.phone) }
  if (!course) errors.course = 'Qaysi kurs qiziqtirishini tanlang.'
  if (form.note.length > NOTE_MAX) errors.note = `Izoh ${NOTE_MAX} belgidan oshmasin.`
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v))
}

const ORDER = ['name', 'phone', 'course', 'note']

/**
 * Application form (TZ §4): saved to the database through POST /api/applications.
 * The chosen course is held by the page, so a course card can fill it in.
 */
export function ApplyForm({ courses, course, onCourseChange }) {
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [state, setState] = useState({ status: 'idle', message: '' })
  const formRef = useRef(null)

  const focusFirst = (errs) => {
    const first = ORDER.find((k) => errs[k])
    if (first) formRef.current?.querySelector(`[name="${first}"]`)?.focus()
  }
  const update = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }))
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }))
  }

  async function submit(event) {
    event.preventDefault()
    const errs = validate(form, course)
    setErrors(errs)
    if (Object.keys(errs).length) {
      setState({ status: 'idle', message: '' })
      focusFirst(errs)
      return
    }
    setState({ status: 'busy', message: '' })
    try {
      await sendApplication({ name: form.name.trim(), phone: apiPhone(form.phone), course, note: form.note.trim() })
      setForm(blank)
      onCourseChange('')
      setState({ status: 'ok', message: 'Arizangiz qabul qilindi.' })
    } catch (err) {
      const fields = serverFieldErrors(err)
      setErrors(fields)
      focusFirst(fields)
      setState({ status: 'error', message: sendErrorMessage(err) })
    }
  }

  const fieldProps = (name) => ({
    id: `apply-${name}`,
    name,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `apply-${name}-error` : undefined,
  })
  const error = (name) =>
    errors[name] && (
      <span className="field__error" id={`apply-${name}-error`}>
        {errors[name]}
      </span>
    )

  if (state.status === 'ok') {
    return (
      <div className="apply-card apply-done" role="status">
        <span className="apply-done__icon" aria-hidden="true">
          <CircleCheck size={44} />
        </span>
        <h3>Rahmat!</h3>
        <p>{state.message} Tez orada siz bilan bog‘lanamiz.</p>
        <button type="button" className="btn btn--green" onClick={() => setState({ status: 'idle', message: '' })}>
          Yana ariza yuborish
        </button>
      </div>
    )
  }

  const busy = state.status === 'busy'
  return (
    <form ref={formRef} className="apply-card apply-form" onSubmit={submit} noValidate aria-busy={busy || undefined}>
      <div className="field">
        <label htmlFor="apply-name">
          Ism familiya <span aria-hidden="true">*</span>
        </label>
        <input {...fieldProps('name')} value={form.name} onChange={(e) => update('name', e.target.value)} autoComplete="name" maxLength={80} required />
        {error('name')}
      </div>
      <div className="field">
        <label htmlFor="apply-phone">
          Telefon raqami <span aria-hidden="true">*</span>
        </label>
        <input
          {...fieldProps('phone')}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={form.phone}
          onChange={(e) => update('phone', formatPhoneInput(e.target.value))}
          placeholder="+998 90 123 45 67"
          required
        />
        {error('phone')}
      </div>
      <div className="field">
        <label htmlFor="apply-course">
          Qiziqqan kurs <span aria-hidden="true">*</span>
        </label>
        <select
          {...fieldProps('course')}
          value={course}
          onChange={(e) => {
            onCourseChange(e.target.value)
            if (errors.course) setErrors((er) => ({ ...er, course: undefined }))
          }}
          required
        >
          <option value="">Kursni tanlang</option>
          {courses.map((c) => (
            <option key={c.id ?? c.name} value={c.name}>
              {c.name}
            </option>
          ))}
          <option value={CONSULTATION}>Bepul konsultatsiya</option>
          <option value="Boshqa">Boshqa / hali aniq emas</option>
        </select>
        {error('course')}
      </div>
      <div className="field">
        <label htmlFor="apply-note">
          Izoh <span className="field__optional">(ixtiyoriy)</span>
        </label>
        <textarea {...fieldProps('note')} value={form.note} onChange={(e) => update('note', e.target.value)} rows={3} maxLength={NOTE_MAX} placeholder="Masalan: qulay vaqt, darajangiz yoki savolingiz" />
        <span className="field__count" aria-hidden="true">
          {form.note.length}/{NOTE_MAX}
        </span>
        {error('note')}
      </div>
      {state.status === 'error' && (
        <p className="apply-error" role="alert">
          <CircleAlert size={18} aria-hidden="true" /> {state.message}
        </p>
      )}
      <button type="submit" className="btn btn--green btn--lg btn--block" disabled={busy}>
        {busy ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
        {busy ? 'Yuborilmoqda…' : 'Ariza yuborish'}
      </button>
    </form>
  )
}
