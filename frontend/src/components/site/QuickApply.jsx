import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, CircleAlert, CircleCheck, LoaderCircle, ShieldCheck } from 'lucide-react'
import { sendApplication } from '../../services/api.js'
import { PHONE_PREFIX, apiPhone, formatPhoneInput, nameError, phoneError, sendErrorMessage, serverFieldErrors } from '../../utils/application.js'
import { CONSULTATION } from '../../utils/site.js'

/** How many courses the card offers as quick choices; the main form lists them all. */
const TOPICS = 5
const blank = { name: '', phone: PHONE_PREFIX, course: '' }

function Topic({ value, label, checked, onPick }) {
  return (
    <label className="topic">
      <input type="radio" name="course" value={value} checked={checked} onChange={() => onPick(value)} />
      <span>
        <Check size={15} strokeWidth={3} aria-hidden="true" />
        {label}
      </span>
    </label>
  )
}

/**
 * The hero's quick sign-up: pick a direction, leave a name and a phone, and the centre
 * calls back. It is saved through the same POST /api/applications as the main form; with
 * "Hali aniq emas" (the default) it is a request for a free consultation.
 */
export function QuickApply({ courses, loading }) {
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [state, setState] = useState({ status: 'idle', message: '', firstName: '' })
  const formRef = useRef(null)
  const topics = courses.slice(0, TOPICS)

  const update = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const focusFirst = (errs) => {
    const first = ['name', 'phone'].find((k) => errs[k])
    if (first) formRef.current?.querySelector(`[name="${first}"]`)?.focus()
  }

  async function submit(event) {
    event.preventDefault()
    const errs = Object.fromEntries(Object.entries({ name: nameError(form.name), phone: phoneError(form.phone) }).filter(([, v]) => v))
    setErrors(errs)
    if (Object.keys(errs).length) {
      setState((s) => ({ ...s, status: 'idle', message: '' }))
      focusFirst(errs)
      return
    }
    setState((s) => ({ ...s, status: 'busy', message: '' }))
    try {
      const name = form.name.trim()
      await sendApplication({ name, phone: apiPhone(form.phone), course: form.course || CONSULTATION, note: '' })
      setForm(blank)
      setState({ status: 'ok', message: '', firstName: name.split(/\s+/)[0] })
    } catch (err) {
      const fields = serverFieldErrors(err)
      setErrors(fields)
      focusFirst(fields)
      setState((s) => ({ ...s, status: 'error', message: sendErrorMessage(err) }))
    }
  }

  if (state.status === 'ok') {
    return (
      <div className="quick quick--done" role="status">
        <span className="quick__done-icon" aria-hidden="true">
          <CircleCheck size={40} />
        </span>
        <h2 className="quick__title">Rahmat, {state.firstName}!</h2>
        <p className="quick__sub">Arizangiz qabul qilindi. Tez orada siz bilan bog‘lanamiz.</p>
        <div className="quick__done-actions">
          <Link className="btn btn--green" to="/#kurslar">
            Kurslarni ko‘rish <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <button type="button" className="text-btn" onClick={() => setState({ status: 'idle', message: '', firstName: '' })}>
            Yana ariza yuborish
          </button>
        </div>
      </div>
    )
  }

  const busy = state.status === 'busy'
  const fieldProps = (name) => ({
    id: `quick-${name}`,
    name,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `quick-${name}-error` : undefined,
  })
  const error = (name) =>
    errors[name] && (
      <span className="field__error" id={`quick-${name}-error`}>
        {errors[name]}
      </span>
    )

  return (
    <form ref={formRef} className="quick" onSubmit={submit} noValidate aria-labelledby="quick-title" aria-busy={busy || undefined}>
      <p className="quick__eyebrow">
        <span className="quick__dot" aria-hidden="true" /> Bepul konsultatsiya
      </p>
      <h2 id="quick-title" className="quick__title">
        Sizga mos kursni birga tanlaymiz
      </h2>
      <p className="quick__sub">Ismingiz va raqamingizni qoldiring: o‘zimiz qo‘ng‘iroq qilib, savollaringizga javob beramiz.</p>

      {(loading || topics.length > 0) && (
        <fieldset className="quick__topics">
          <legend>Qaysi yo‘nalish qiziqtiradi?</legend>
          <div className="topics">
            {loading ? (
              [0, 1, 2].map((i) => <span key={i} className="topic-skeleton shimmer" aria-hidden="true" />)
            ) : (
              <>
                {/* First, so the chosen chip is in view on phones, where the row scrolls sideways. */}
                <Topic value="" label="Hali aniq emas" checked={form.course === ''} onPick={(v) => update('course', v)} />
                {topics.map((c) => (
                  <Topic key={c.id ?? c.name} value={c.name} label={c.name} checked={form.course === c.name} onPick={(v) => update('course', v)} />
                ))}
              </>
            )}
          </div>
        </fieldset>
      )}

      <div className="quick__fields">
        <div className="field">
          <label htmlFor="quick-name">Ismingiz</label>
          <input {...fieldProps('name')} value={form.name} onChange={(e) => update('name', e.target.value)} autoComplete="name" maxLength={80} placeholder="Ism familiya" required />
          {error('name')}
        </div>
        <div className="field">
          <label htmlFor="quick-phone">Telefon</label>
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
      </div>

      {state.status === 'error' && (
        <p className="apply-error" role="alert">
          <CircleAlert size={18} aria-hidden="true" /> {state.message}
        </p>
      )}
      <button type="submit" className="btn btn--green btn--lg btn--block quick__submit" disabled={busy}>
        {busy ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : null}
        {busy ? 'Yuborilmoqda…' : 'Konsultatsiyaga yozilish'}
        {!busy && <ArrowRight size={18} aria-hidden="true" />}
      </button>
      <p className="quick__note">
        <ShieldCheck size={16} aria-hidden="true" /> Ma’lumotlaringiz faqat siz bilan bog‘lanish uchun ishlatiladi.
      </p>
    </form>
  )
}
