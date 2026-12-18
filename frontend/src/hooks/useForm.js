import { useCallback, useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../services/http.js'

/**
 * Form state with server-side validation errors (TZ §20, §22.9).
 *   const form = useForm(initial)
 *   <Field error={form.errors.name}><Input {...form.field('name')} /></Field>
 *   <form onSubmit={form.handleSubmit(async (values) => api.create(values))}>
 * On failure the API's per-field messages are shown under the fields and the
 * general message is returned in form.error.
 */
export function useForm(initial) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const set = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }))
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e))
  }, [])

  /** Props for a text-like input bound to `name`. */
  const field = (name) => ({
    name,
    value: values[name] ?? '',
    onChange: (event) => set(name, event.target.value),
  })

  /** Wraps a submit handler: prevents the page reload, tracks `submitting`, maps API errors. */
  const handleSubmit = (onSubmit, { validate } = {}) => async (event) => {
    event?.preventDefault()
    if (submitting) return undefined
    const clientErrors = validate?.(values) ?? {}
    if (Object.values(clientErrors).some(Boolean)) {
      setErrors(clientErrors)
      setError('Belgilangan maydonlarni to‘g‘rilang.')
      return undefined
    }
    setSubmitting(true)
    setError('')
    setErrors({})
    try {
      return await onSubmit(values)
    } catch (err) {
      setErrors(getFieldErrors(err))
      setError(getErrorMessage(err))
      return undefined
    } finally {
      setSubmitting(false)
    }
  }

  const reset = useCallback((next) => {
    setValues(next)
    setErrors({})
    setError('')
  }, [])

  return { values, set, setValues, field, errors, setErrors, error, setError, submitting, handleSubmit, reset }
}
