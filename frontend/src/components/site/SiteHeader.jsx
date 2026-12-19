import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Instagram, Menu, Phone, Send, X } from 'lucide-react'
import { useActiveSection } from '../../hooks/useActiveSection.js'
import { contactInfo, formatPhone } from '../../utils/site.js'
import { Logo } from './Brand.jsx'

/**
 * Sticky site header: logo, section links, the "Kursga yozilish" button and, on
 * phones, a full-screen menu. It turns compact with a shadow once the page scrolls.
 * `applyTo` is where the button leads: the form on this page, or the home page's.
 */
export function SiteHeader({ center, sections, applyTo }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8)
  const links = sections.filter((s) => s.menu !== false)
  // Sections live on the home page only; elsewhere no menu link is marked.
  const active = useActiveSection(links.map((s) => s.id), useLocation().pathname === '/')
  const { phones, telegram, instagram } = contactInfo(center)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // The phone menu covers the page: lock scrolling behind it and close it with Escape.
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.classList.add('menu-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('menu-open')
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <header className={`topbar${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
      <div className="wrap topbar__row">
        <Logo center={center} />
        <nav className="topbar__nav" aria-label="Asosiy menyu">
          <Link to="/" className="topbar__home">
            Bosh sahifa
          </Link>
          {links.map((s) => (
            <Link key={s.id} to={`/#${s.id}`} aria-current={active === s.id ? 'location' : undefined}>
              {s.label}
            </Link>
          ))}
        </nav>
        <Link className="btn btn--gold topbar__cta" to={applyTo}>
          Kursga yozilish
        </Link>
        <button
          type="button"
          className="topbar__burger"
          aria-label={open ? 'Menyuni yopish' : 'Menyuni ochish'}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={26} aria-hidden="true" /> : <Menu size={26} aria-hidden="true" />}
        </button>
      </div>

      <div id="mobile-menu" className="drawer" hidden={!open}>
        <nav className="drawer__nav" aria-label="Menyu" onClick={close}>
          <Link to="/" style={{ '--i': 0 }}>
            Bosh sahifa
          </Link>
          {links.map((s, i) => (
            <Link key={s.id} to={`/#${s.id}`} style={{ '--i': i + 1 }}>
              {s.label}
            </Link>
          ))}
        </nav>
        <div className="drawer__foot">
          <Link className="btn btn--gold btn--lg btn--block" to={applyTo} onClick={close}>
            Kursga yozilish
          </Link>
          {phones[0] && (
            <a className="drawer__phone" href={`tel:${phones[0]}`}>
              <Phone size={18} aria-hidden="true" /> {formatPhone(phones[0])}
            </a>
          )}
          {(telegram || instagram) && (
            <div className="drawer__social">
              {telegram && (
                <a href={telegram} target="_blank" rel="noopener noreferrer" aria-label="Telegram">
                  <Send size={20} aria-hidden="true" />
                </a>
              )}
              {instagram && (
                <a href={instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                  <Instagram size={20} aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
