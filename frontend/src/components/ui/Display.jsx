import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { Skeleton } from './StateViews.jsx'

/** tone: neutral | success | warning | danger | info | gold */
export function Badge({ tone = 'neutral', children }) {
  return <span className={`ui-badge ui-badge--${tone}`}>{children}</span>
}

/** Badge for a status value using a label map: { value: { label, tone } }. */
export function StatusBadge({ map, value }) {
  const entry = map[value]
  if (!entry) return null
  return <Badge tone={entry.tone}>{entry.label}</Badge>
}

/** Content panel with optional title and header actions. */
export function Card({ title, description, actions, children, className = '', padded = true, as: Tag = 'section' }) {
  return (
    <Tag className={`ui-card ${className}`.trim()}>
      {(title || actions) && (
        <header className="ui-card__header">
          <div>
            {title && <h2 className="ui-card__title">{title}</h2>}
            {description && <p className="ui-card__description">{description}</p>}
          </div>
          {actions && <div className="ui-card__actions">{actions}</div>}
        </header>
      )}
      <div className={padded ? 'ui-card__body' : undefined}>{children}</div>
    </Tag>
  )
}

/** Dashboard statistic (TZ §6). tone: green | gold | walnut | danger */
export function StatCard({ label, value, icon: Icon, tone = 'green', hint, loading = false }) {
  return (
    <article className={`ui-stat ui-stat--${tone}`}>
      <div className="ui-stat__top">
        <p className="ui-stat__label">{label}</p>
        {Icon && (
          <span className="ui-stat__icon" aria-hidden="true">
            <Icon size={18} />
          </span>
        )}
      </div>
      {loading ? <Skeleton width="60%" height={30} /> : <p className="ui-stat__value">{value}</p>}
      {hint && <p className="ui-stat__hint">{hint}</p>}
    </article>
  )
}

/** items: [{ label, to? }]; the last item is the current page. */
export function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Joylashuv" className="ui-breadcrumbs">
      <ol>
        {items.map((item, i) => {
          const last = i === items.length - 1
          return (
            <li key={item.label}>
              {item.to && !last ? <Link to={item.to}>{item.label}</Link> : <span aria-current={last ? 'page' : undefined}>{item.label}</span>}
              {!last && <ChevronRight size={14} aria-hidden="true" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** Top of every admin page: breadcrumb, title, description and page actions (TZ §5). */
export function PageHeader({ title, description, breadcrumbs, actions }) {
  return (
    <div className="ui-page-header">
      <div className="ui-page-header__text">
        {breadcrumbs && <Breadcrumbs items={breadcrumbs} />}
        <h1 className="ui-page-header__title">{title}</h1>
        {description && <p className="ui-page-header__description">{description}</p>}
      </div>
      {actions && <div className="ui-page-header__actions">{actions}</div>}
    </div>
  )
}
