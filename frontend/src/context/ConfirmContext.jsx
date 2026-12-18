import { createContext, useCallback, useContext, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import Modal from '../components/ui/Modal.jsx'
import Button from '../components/ui/Button.jsx'

const ConfirmContext = createContext(null)

/**
 * Confirmation before destructive actions (TZ §20).
 *   const confirm = useConfirm()
 *   if (await confirm({ title: 'O‘chirilsinmi?', message: '…', confirmLabel: 'O‘chirish', tone: 'danger' })) { … }
 */
export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null)

  const confirm = useCallback((options) => new Promise((resolve) => setRequest({ ...options, resolve })), [])

  const settle = (result) => {
    request?.resolve(result)
    setRequest(null)
  }

  const danger = request?.tone === 'danger'
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(request)}
        onClose={() => settle(false)}
        size="sm"
        title={request?.title ?? ''}
        footer={
          <>
            {/* For destructive actions the safe choice gets focus, so a stray Enter deletes nothing. */}
            <Button variant="secondary" onClick={() => settle(false)} data-autofocus={danger ? '' : undefined}>
              {request?.cancelLabel ?? 'Bekor qilish'}
            </Button>
            <Button variant={danger ? 'danger' : 'primary'} onClick={() => settle(true)} data-autofocus={danger ? undefined : ''}>
              {request?.confirmLabel ?? 'Tasdiqlash'}
            </Button>
          </>
        }
      >
        <div className={`ui-confirm${danger ? ' ui-confirm--danger' : ''}`}>
          {danger && <TriangleAlert size={22} aria-hidden="true" />}
          <p>{request?.message}</p>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  const context = useContext(ConfirmContext)
  if (!context) throw new Error('useConfirm must be used inside <ConfirmProvider>')
  return context
}
