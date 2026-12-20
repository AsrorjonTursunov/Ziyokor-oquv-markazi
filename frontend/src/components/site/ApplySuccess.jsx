import { useEffect, useRef } from 'react'
import { CircleCheck } from 'lucide-react'
import { useSite } from '../../context/SiteContext.jsx'
import { pickWisdom, sayingLines } from '../../utils/site.js'

/** Gold sparkles around the saying: purely decorative, hidden when motion is reduced. */
const SPARKS = 6
/** The words light up one after another, at most this far apart and within REVEAL seconds in all. */
const STEP = 0.18
const REVEAL = 1.4

/**
 * What a visitor sees after sending an application, in both the hero card and the main
 * form: a saying in gold letters on moss (the admin's own, or "O‘qigan inson xor
 * bo‘lmaydi."), lit word by word like the lettering on the centre's wall, then a
 * personal thank-you. `seed` picks the saying when the admin wrote several.
 */
export function ApplySuccess({ variant, name, seed, children }) {
  const { site } = useSite()
  const ref = useRef(null)
  const saying = pickWisdom(site.center.wisdom, seed)
  const lines = sayingLines(saying)
  const words = lines.flat().length
  // Each word's place in the whole saying, so the words light up one after another.
  const starts = lines.map((_, l) => lines.slice(0, l).flat().length)
  const size = saying.length <= 36 ? 'lg' : saying.length <= 70 ? 'md' : 'sm'
  const step = Math.min(STEP, REVEAL / words)

  // The form (and the button that was pressed) is gone: keep keyboard focus here. The card
  // is shorter than the form, so on a phone it can end up above the screen: bring it back.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.focus({ preventScroll: true })
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'instant' : 'smooth' })
  }, [])

  return (
    <div ref={ref} className={`wisdom wisdom--${variant}`} role="status" tabIndex={-1} style={{ '--words': words, '--step': `${step.toFixed(3)}s` }}>
      <p className="wisdom__eyebrow">
        <CircleCheck size={16} aria-hidden="true" /> Arizangiz qabul qilindi
      </p>
      <blockquote className={`wisdom__quote wisdom__quote--${size}`}>
        <p>
          {lines.map((line, l) => (
            <span key={l} className="wisdom__line">
              {line.map((word, w) => (
                <span key={w}>
                  {w > 0 && ' '}
                  <span className="wisdom__word" style={{ '--i': starts[l] + w }}>
                    {word}
                  </span>
                </span>
              ))}
              {l < lines.length - 1 && ' '}
            </span>
          ))}
        </p>
      </blockquote>
      <span className="wisdom__rule" aria-hidden="true" />
      <p className="wisdom__thanks">
        <strong>Rahmat, {name}!</strong> Ilm yo‘lidagi birinchi qadamni qo‘ydingiz. Tez orada siz bilan bog‘lanamiz.
      </p>
      <div className="wisdom__actions">{children}</div>
      <span className="wisdom__sparks" aria-hidden="true">
        {Array.from({ length: SPARKS }, (_, i) => (
          <span key={i} className="wisdom__spark" />
        ))}
      </span>
    </div>
  )
}
