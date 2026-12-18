import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'

/**
 * Accessible modal built on the native <dialog> element: the browser traps focus,
 * closes on Escape and restores focus to the opener.
 */
export default function Modal({ open, onClose, title, description, children, footer, size = 'md', dismissible = true }) {
  const ref = useRef(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // React's autoFocus cannot work inside a closed <dialog>, and the browser would
      // focus the close button. Focus [data-autofocus], else the first form field.
      const target = dialog.querySelector(
        '[data-autofocus], .ui-modal__body input:not([type="hidden"]):not(:disabled), .ui-modal__body select, .ui-modal__body textarea',
      )
      target?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={`ui-modal ui-modal--${size}`}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault() // React state decides when the dialog closes
        if (dismissible) onClose?.()
      }}
      onClick={(event) => {
        if (dismissible && event.target === event.currentTarget) onClose?.() // backdrop click
      }}
    >
      {open && (
        <div className="ui-modal__panel">
          <header className="ui-modal__header">
            <div>
              <h2 id={titleId} className="ui-modal__title">{title}</h2>
              {description && <p id={descriptionId} className="ui-modal__description">{description}</p>}
            </div>
            {dismissible && (
              <button type="button" className="ui-modal__close" onClick={onClose} aria-label="Yopish">
                <X size={20} aria-hidden="true" />
              </button>
            )}
          </header>
          {children && <div className="ui-modal__body">{children}</div>}
          {footer && <footer className="ui-modal__footer">{footer}</footer>}
        </div>
      )}
    </dialog>
  )
}
