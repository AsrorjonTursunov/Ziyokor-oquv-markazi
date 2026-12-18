import { CircleAlert, RefreshCw } from 'lucide-react'
import Button from './Button.jsx'

/** Shown when a list or section has no data yet (TZ §20 empty state). */
export function EmptyState({ icon: Icon, title, description, action, compact = false }) {
  return (
    <div className={`ui-empty${compact ? ' ui-empty--compact' : ''}`}>
      {Icon && (
        <span className="ui-empty__icon" aria-hidden="true">
          <Icon size={compact ? 20 : 26} />
        </span>
      )}
      <p className="ui-empty__title">{title}</p>
      {description && <p className="ui-empty__description">{description}</p>}
      {action && <div className="ui-empty__action">{action}</div>}
    </div>
  )
}

/** Shown when loading failed, with a retry button (TZ §20 error state). */
export function ErrorState({ message, onRetry, compact = false }) {
  return (
    <div className={`ui-error${compact ? ' ui-error--compact' : ''}`} role="alert">
      <CircleAlert size={compact ? 20 : 26} aria-hidden="true" />
      <p>{message || 'Ma’lumotlarni yuklab bo‘lmadi.'}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => onRetry()}>
          Qayta urinish
        </Button>
      )}
    </div>
  )
}

/** Placeholder blocks while content loads. */
export function Skeleton({ width = '100%', height = 16, radius, className = '' }) {
  return <span className={`ui-skeleton ${className}`.trim()} style={{ width, height, borderRadius: radius }} aria-hidden="true" />
}

/** Inline alert for form-level messages. tone: danger | warning | info | success */
export function Alert({ tone = 'danger', icon: Icon = CircleAlert, children }) {
  return (
    <div className={`ui-alert ui-alert--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}
