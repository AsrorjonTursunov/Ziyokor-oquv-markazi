import { forwardRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

/** Text input; `icon` adds a leading icon inside the field. */
export const Input = forwardRef(function Input({ icon: Icon, className = '', ...rest }, ref) {
  if (!Icon) return <input ref={ref} className={`ui-input ${className}`.trim()} {...rest} />
  return (
    <span className="ui-input-wrap">
      <Icon size={18} className="ui-input-wrap__icon" aria-hidden="true" />
      <input ref={ref} className={`ui-input ui-input--with-icon ${className}`.trim()} {...rest} />
    </span>
  )
})

export const Select = forwardRef(function Select({ className = '', children, ...rest }, ref) {
  return (
    <select ref={ref} className={`ui-input ui-select ${className}`.trim()} {...rest}>
      {children}
    </select>
  )
})

export const Textarea = forwardRef(function Textarea({ className = '', rows = 3, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={`ui-input ui-textarea ${className}`.trim()} {...rest} />
})

/** Password input with a show/hide toggle. */
export const PasswordInput = forwardRef(function PasswordInput({ icon: Icon, className = '', ...rest }, ref) {
  const [visible, setVisible] = useState(false)
  return (
    <span className="ui-input-wrap">
      {Icon && <Icon size={18} className="ui-input-wrap__icon" aria-hidden="true" />}
      <input
        ref={ref}
        type={visible ? 'text' : 'password'}
        className={`ui-input ui-input--with-toggle${Icon ? ' ui-input--with-icon' : ''} ${className}`.trim()}
        {...rest}
      />
      <button
        type="button"
        className="ui-input-wrap__toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
        aria-pressed={visible}
      >
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </span>
  )
})
