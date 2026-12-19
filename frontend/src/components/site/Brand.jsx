import { Link } from 'react-router-dom'

/** The centre's uploaded logo, or the ZIYOKOR wordmark in gold capitals. */
export function Logo({ center, to = '/', className = '' }) {
  const content = center.logoUrl ? (
    <img src={center.logoUrl} alt={center.name} height="44" />
  ) : (
    <>
      <span className="brand__word">{center.name}</span>
      {!/markaz/i.test(center.name) && <span className="brand__sub">o‘quv markazi</span>}
    </>
  )
  return (
    <Link className={`brand ${className}`.trim()} to={to} aria-label={`${center.name} — bosh sahifa`}>
      {content}
    </Link>
  )
}

/** A row of herringbone panels used as a background (application section, footer edge). */
export function WoodWall({ panels = 6, className = '' }) {
  return (
    <div className={`woodwall ${className}`.trim()} style={{ '--panels': panels }} aria-hidden="true">
      {Array.from({ length: panels }, (_, i) => (
        <span key={i} className="wood" />
      ))}
    </div>
  )
}
