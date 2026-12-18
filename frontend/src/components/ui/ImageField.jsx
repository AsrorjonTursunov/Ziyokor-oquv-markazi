import { useId, useRef, useState } from 'react'
import { ImageUp, Trash2 } from 'lucide-react'
import { getErrorMessage } from '../../services/http.js'
import { IMAGE_ACCEPT, resizeImage } from '../../utils/image.js'
import Button from './Button.jsx'

/**
 * Image with preview, upload, replace and remove (logo, teacher photo).
 * onUpload(dataUrl) and onRemove() return promises; errors are shown here.
 */
export function ImageField({ value, onUpload, onRemove, label, hint, placeholder: Placeholder = ImageUp, square = false, maxSize = 800, shape = 'square' }) {
  const inputId = useId()
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (action) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(err.response ? getErrorMessage(err) : err.message)
    } finally {
      setBusy(false)
    }
  }

  const choose = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) run(async () => onUpload(await resizeImage(file, { maxSize, square })))
  }

  return (
    <div className="ui-image-field">
      <span className={`ui-image-field__preview ui-image-field__preview--${shape}`}>
        {value ? <img src={value} alt={label} /> : <Placeholder size={28} aria-hidden="true" />}
      </span>
      <div className="ui-image-field__body">
        <strong>{label}</strong>
        {hint && <span className="ui-muted">{hint}</span>}
        <span className="ui-image-field__actions">
          <input ref={inputRef} id={inputId} type="file" accept={IMAGE_ACCEPT} className="sr-only" onChange={choose} disabled={busy} />
          <Button size="sm" variant="secondary" icon={ImageUp} loading={busy} onClick={() => inputRef.current?.click()}>
            {value ? 'Almashtirish' : 'Rasm yuklash'}
          </Button>
          {value && (
            <Button size="sm" variant="ghost" icon={Trash2} disabled={busy} onClick={() => run(onRemove)}>
              O‘chirish
            </Button>
          )}
        </span>
        {error && <span className="ui-field__error" role="alert">{error}</span>}
      </div>
    </div>
  )
}
