import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'

const ToastContext = createContext(null)
const ICONS = { success: CircleCheck, error: CircleAlert, info: Info }

/** Success / error notifications in the corner of the screen (TZ §20). */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const counter = useRef(0)

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const push = useCallback(
    (tone, message, { duration = tone === 'error' ? 6000 : 3500 } = {}) => {
      if (!message) return
      const id = ++counter.current
      setToasts((list) => [...list.slice(-3), { id, tone, message }])
      if (duration) setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )

  const api = useMemo(
    () => ({
      success: (message, options) => push('success', message, options),
      error: (message, options) => push('error', message, options),
      info: (message, options) => push('info', message, options),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="ui-toasts" aria-live="polite" aria-relevant="additions">
        {toasts.map((t) => {
          const Icon = ICONS[t.tone]
          return (
            <div key={t.id} className={`ui-toast ui-toast--${t.tone}`}>
              <Icon size={18} aria-hidden="true" />
              <p>{t.message}</p>
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Yopish">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside <ToastProvider>')
  return context
}
