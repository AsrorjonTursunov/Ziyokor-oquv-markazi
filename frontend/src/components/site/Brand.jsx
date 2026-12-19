/** The centre's uploaded logo, or the ZIYOKOR wordmark in gold capitals. */
export function Logo({ center, href = '/', className = '' }) {
  const content = center.logoUrl ? (
    <img src={center.logoUrl} alt={center.name} height="44" />
  ) : (
    <>
      <span className="brand__word">{center.name}</span>
      {!/markaz/i.test(center.name) && <span className="brand__sub">o‘quv markazi</span>}
    </>
  )
  if (!href) return <span className={`brand ${className}`.trim()}>{content}</span>
  return (
    <a className={`brand ${className}`.trim()} href={href} aria-label={`${center.name} — bosh sahifa`}>
      {content}
    </a>
  )
}

/**
 * The reception wall of the centre, drawn in CSS: walnut herringbone panels with
 * gold seams, a moss frame and mirror-gold letters. When the admin uploads a real
 * photo of the building or interior, the photo takes its place in the same frame.
 */
export function WallArt({ photoUrl, alt, className = '' }) {
  return (
    <figure className={`wall ${className}`.trim()}>
      <div className="wall__frame">
        {photoUrl ? (
          <img className="wall__photo" src={photoUrl} alt={alt} />
        ) : (
          <div className="wall__panels" aria-hidden="true">
            <span className="wood" />
            <span className="wood" />
            <span className="wood" />
            <span className="wall__sign">
              <span className="wall__word">ZIYOKOR</span>
              <span className="wall__motto">ILM OL O‘ZGAR O‘ZGARTIR</span>
            </span>
          </div>
        )}
      </div>
    </figure>
  )
}

/** A row of herringbone panels used as a background (the application section, the footer edge). */
export function WoodWall({ panels = 6, className = '' }) {
  return (
    <div className={`woodwall ${className}`.trim()} aria-hidden="true">
      {Array.from({ length: panels }, (_, i) => (
        <span key={i} className="wood" />
      ))}
    </div>
  )
}
