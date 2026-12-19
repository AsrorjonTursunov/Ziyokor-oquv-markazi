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

/**
 * The hero picture in an arched frame. With a real photo uploaded in Settings
 * ("Markaz surati") the photo is shown; until then, a drawing of the centre's
 * reception wall (walnut herringbone, gold seams, the motto) holds its place.
 * The drawing is decorative and never presented as a photograph.
 */
export function WallArt({ photoUrl, alt, className = '' }) {
  return (
    <figure className={`arch ${className}`.trim()}>
      <div className="arch__frame">
        {photoUrl ? (
          <img className="arch__photo" src={photoUrl} alt={alt} width="640" height="800" fetchpriority="high" />
        ) : (
          <div className="arch__wall" aria-hidden="true">
            <span className="wood" />
            <span className="wood" />
            <span className="wood" />
            <span className="arch__sign">
              <span className="arch__word">ZIYOKOR</span>
              <span className="arch__motto">ILM OL · O‘ZGAR · O‘ZGARTIR</span>
            </span>
          </div>
        )}
      </div>
    </figure>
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
