import { useId } from 'react'
import { Alert, Button, Modal } from '../../ui/index.js'

/**
 * A modal with a form, Cancel and Save. Validation happens on the server, so the
 * messages are the same everywhere; field errors appear under each field and the
 * general message at the top.
 */
export default function FormModal({
  title, description, onClose, onSubmit, submitting, error, submitLabel = 'Saqlash', submitVariant = 'primary', cancelLabel = 'Bekor qilish', size, children, extraActions,
}) {
  const formId = useId()
  return (
    <Modal
      open
      onClose={onClose}
      dismissible={!submitting}
      title={title}
      description={description}
      size={size}
      footer={
        <>
          {extraActions && <div className="ui-modal__extra">{extraActions}</div>}
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            {cancelLabel}
          </Button>
          <Button type="submit" form={formId} loading={submitting} variant={submitVariant}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} className="ui-form" onSubmit={onSubmit} noValidate>
        {error && <Alert>{error}</Alert>}
        {children}
      </form>
    </Modal>
  )
}
