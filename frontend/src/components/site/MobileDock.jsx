import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Phone } from 'lucide-react'
import { contactInfo } from '../../utils/site.js'

const FIELD = 'input, textarea, select'

/**
 * The bar may show when no block marked data-dock-hide (the hero, the application
 * form, the footer…) is on screen and no form field is in use: on a phone the
 * keyboard would otherwise push the bar over the field being typed in.
 */
function dockAllowed() {
  if (document.activeElement?.matches?.(FIELD)) return false
  const bottom = window.innerHeight
  for (const block of document.querySelectorAll('[data-dock-hide]')) {
    const box = block.getBoundingClientRect()
    if (box.bottom > 96 && box.top < bottom - 48) return false
  }
  return true
}

/**
 * On phones: a bar fixed to the bottom of the screen with "Qo‘ng‘iroq" (when a phone
 * number is filled in) and "Kursga yozilish". Hidden on wider screens by CSS.
 */
export function MobileDock({ center, applyTo }) {
  const { pathname } = useLocation()
  const [shown, setShown] = useState(false)
  const phone = contactInfo(center).phones[0]

  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setShown(dockAllowed()))
    }
    update()
    // Blocks appear once the site's content has loaded: check again a little later.
    const later = window.setTimeout(update, 700)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', update)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(later)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', update)
    }
  }, [pathname])

  return (
    <nav className="dock" aria-label="Tezkor aloqa" data-shown={shown ? '' : undefined}>
      {phone && (
        <a className="dock__call" href={`tel:${phone}`}>
          <Phone size={18} aria-hidden="true" /> Qo‘ng‘iroq
        </a>
      )}
      <Link className="dock__apply" to={applyTo}>
        Kursga yozilish <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </nav>
  )
}
