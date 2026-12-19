import { ChevronDown } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'

/**
 * A page section with the shared heading: gold eyebrow, serif title and an optional
 * lead. `head="split"` puts the lead beside the title on wide screens.
 */
export function Section({ id, eyebrow, title, lead, tone = 'light', head = 'stack', className = '', children }) {
  const headingId = `${id}-title`
  return (
    <section id={id} className={`sec sec--${tone} ${className}`.trim()} aria-labelledby={headingId}>
      <div className="wrap">
        <header className={`sec__head sec__head--${head}`} {...reveal()}>
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h2 id={headingId}>{title}</h2>
          </div>
          {lead && <p className="sec__lead">{lead}</p>}
        </header>
        {children}
      </div>
    </section>
  )
}

/** "Show all (12)" / "Show less" under a list cut by useShowMore. */
export function MoreButton({ more, label, controls }) {
  if (!more.hidden) return null
  return (
    <div className="more">
      <button type="button" className="btn btn--quiet" aria-expanded={more.expanded} aria-controls={controls} onClick={more.toggle}>
        {more.expanded ? 'Kamroq ko‘rsatish' : `${label} (${more.hidden + more.visible.length})`}
        <ChevronDown size={18} aria-hidden="true" className={more.expanded ? 'is-flipped' : ''} />
      </button>
    </div>
  )
}
