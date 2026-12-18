import { useCallback, useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../services/http.js'

/**
 * Form state with server-side validation errors (TZ §20, §22.9).
 *   const form = useForm(initial)
 *   <Field error={form.errors.name}><Input {...form.field('name')} /></Field>
 *   <form onSubmit={form.handleSubmit(async (values) => api.create(values))}>
 * On failure the API's per-field messages are shown under the fields and the
 * general message is returned in form.error. When that message only sums up
 * field errors, it disappears once every marked field has been corrected.
 */
export function useForm(initial) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  // fromFields: the message only sums up the field errors below it.
  const [general, setGeneral] = useState({ message: '', fromFields: false })
  const setError = useCallback((message) => setGeneral({ message, fromFields: false }), [])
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
      setGeneral({ message: 'Belgilangan maydonlarni to‘g‘rilang.', fromFields: true })
      return undefined
    }
    setSubmitting(true)
    setError('')
    setErrors({})
    try {
      return await onSubmit(values)
    } catch (err) {
      const fieldErrors = getFieldErrors(err)
      setErrors(fieldErrors)
      setGeneral({ message: getErrorMessage(err), fromFields: Object.values(fieldErrors).some(Boolean) })
      return undefined
    } finally {
      setSubmitting(false)
    }
  }

  const reset = useCallback((next) => {
    setValues(next)
    setErrors({})
    setGeneral({ message: '', fromFields: false })
  }, [])

  const error = general.fromFields && !Object.values(errors).some(Boolean) ? '' : general.message

  return { values, set, setValues, field, errors, setErrors, error, setError, submitting, handleSubmit, reset }
}
