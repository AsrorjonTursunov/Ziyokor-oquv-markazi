import { useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { ArrowLeft, Lock, User } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { getErrorMessage, getFieldErrors } from '../../services/http.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { Alert, Button, Field, Input, PageLoader, PasswordInput } from '../../components/ui/index.js'

/** Where to go after login: the admin page the user originally asked for, if any. */
function targetAfterLogin(state) {
  const from = state?.from
  if (from?.pathname?.startsWith('/admin/') && from.pathname !== '/admin/login') return `${from.pathname}${from.search ?? ''}`
  return '/admin/dashboard'
}

/** /admin/login (TZ §5) */
export default function Login() {
  useDocumentTitle('Kirish')
  const { status, login, notice } = useAuth()
  const location = useLocation()
  const passwordRef = useRef(null)
  const [form, setForm] = useState({ username: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [capsLock, setCapsLock] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'loading') return <PageLoader full />
  if (status === 'authenticated') return <Navigate to={targetAfterLogin(location.state)} replace />

  const update = (name) => (event) => {
    setForm((f) => ({ ...f, [name]: event.target.value }))
    setFieldErrors((e) => ({ ...e, [name]: undefined }))
  }

  async function submit(event) {
    event.preventDefault()
    const errors = {}
    if (!form.username.trim()) errors.username = 'Loginni kiriting.'
    if (!form.password) errors.password = 'Parolni kiriting.'
    setFieldErrors(errors)
    setError('')
    if (Object.keys(errors).length) return

    setSubmitting(true)
    try {
      await login(form.username.trim(), form.password)
      // On success the auth state changes and this page redirects itself.
    } catch (err) {
      setError(getErrorMessage(err))
      setFieldErrors(getFieldErrors(err))
      setForm((f) => ({ ...f, password: '' }))
      setSubmitting(false)
      passwordRef.current?.focus()
    }
  }

  return (
    <div className="login">
      <aside className="login__brand" aria-hidden="true">
        <span className="login__logo">ZIYOKOR</span>
        <p className="login__slogan">
          <span>ILM OL.</span>
          <span>O‘ZGAR.</span>
          <span>O‘ZGARTIR.</span>
        </p>
        <p className="login__caption">O‘quv markazi boshqaruv tizimi</p>
      </aside>

      <main className="login__panel">
        <div className="login__card">
          <h1 className="login__title">Tizimga kirish</h1>
          <p className="login__lead">Boshqaruv paneliga kirish uchun login va parolingizni kiriting.</p>

          {notice && !error && <Alert tone="warning">{notice}</Alert>}
          {error && <Alert tone="danger">{error}</Alert>}

          <form className="login__form" onSubmit={submit} noValidate>
            <Field label="Login" error={fieldErrors.username}>
              <Input
                icon={User}
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoFocus
                maxLength={64}
                value={form.username}
                onChange={update('username')}
              />
            </Field>
            <Field label="Parol" error={fieldErrors.password} hint={capsLock ? 'Caps Lock yoqilgan.' : undefined}>
              <PasswordInput
                ref={passwordRef}
                icon={Lock}
                name="password"
                autoComplete="current-password"
                maxLength={256}
                value={form.password}
                onChange={update('password')}
                onKeyUp={(e) => setCapsLock(e.getModifierState?.('CapsLock') ?? false)}
              />
            </Field>
            <Button type="submit" size="lg" block loading={submitting}>
              {submitting ? 'Tekshirilmoqda…' : 'Kirish'}
            </Button>
          </form>

          <a className="login__back" href="/">
            <ArrowLeft size={16} aria-hidden="true" /> Saytga qaytish
          </a>
        </div>
        <p className="login__foot">© {new Date().getFullYear()} ZIYOKOR</p>
      </main>
    </div>
  )
}
