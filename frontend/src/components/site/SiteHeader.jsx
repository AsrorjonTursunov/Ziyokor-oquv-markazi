import { useEffect, useState } from 'react'
import { Menu, Phone, X } from 'lucide-react'
import { useActiveSection } from '../../hooks/useActiveSection.js'
import { formatPhone } from '../../utils/site.js'
import { Logo } from './Brand.jsx'

/** Sticky site header: logo, section links (TZ §4), the application button and a phone menu. */
export function SiteHeader({ center, sections, phone }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8)
  const links = sections.filter((s) => s.menu !== false)
  const active = useActiveSection(links.map((s) => s.id))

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
          <a href="/#" className="topbar__home">Bosh sahifa</a>
          {links.map((s) => (
            <a key={s.id} href={`/#${s.id}`} aria-current={active === s.id ? 'location' : undefined}>
              {s.label}
            </a>
          ))}
        </nav>
        <a className="btn btn--gold topbar__cta" href="/#ariza">
          Ariza topshirish
        </a>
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
          <a href="/#">Bosh sahifa</a>
          {links.map((s) => (
            <a key={s.id} href={`/#${s.id}`}>
              {s.label}
            </a>
          ))}
        </nav>
        <div className="drawer__foot">
          <a className="btn btn--gold btn--block" href="/#ariza" onClick={close}>
            Ariza topshirish
          </a>
          {phone && (
            <a className="drawer__phone" href={`tel:${phone}`}>
              <Phone size={18} aria-hidden="true" /> {formatPhone(phone)}
            </a>
          )}
        </div>
      </div>
    </header>
  )
}
