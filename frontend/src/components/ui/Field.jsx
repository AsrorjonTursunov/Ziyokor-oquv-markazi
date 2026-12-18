import { cloneElement, useId } from 'react'

/**
 * Label + control + hint/error, wired together for screen readers.
 *   <Field label="Telefon" error={errors.phone} required><Input name="phone" /></Field>
 */
export default function Field({ label, hint, error, required = false, id, className = '', children }) {
  const autoId = useId()
  const controlId = id ?? autoId
  const hintId = `${controlId}-hint`
  const errorId = `${controlId}-error`
  const describedBy = [hint && !error && hintId, error && errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={`ui-field${error ? ' ui-field--error' : ''} ${className}`.trim()}>
      {label && (
        <label className="ui-field__label" htmlFor={controlId}>
          {label}
          {required && <span className="ui-field__required" aria-hidden="true"> *</span>}
        </label>
      )}
      {cloneElement(children, {
        id: controlId,
        required: required || undefined,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && !error && <p id={hintId} className="ui-field__hint">{hint}</p>}
      {error && <p id={errorId} className="ui-field__error">{error}</p>}
    </div>
  )
}
