import { Link } from 'react-router-dom'
import { ArrowUp, Instagram, Send } from 'lucide-react'
import { contactInfo, courseHref, formatPhone } from '../../utils/site.js'
import { Logo, WoodWall } from './Brand.jsx'

const toTop = () => window.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })

/**
 * Site footer: brand, sections, courses, contacts and social links. When no contact
 * details are filled in yet, it carries the "aloqa" anchor, so the menu link still
 * leads somewhere.
 */
export function SiteFooter({ center, sections, courses }) {
  const { phones, telegram, instagram, any } = contactInfo(center)
  const year = new Date().getFullYear()
  const listed = courses.filter((c) => c.id).slice(0, 6)
  return (
    <footer className="footer" id={any ? undefined : 'aloqa'}>
      <WoodWall panels={8} className="footer__edge" />
      <div className="wrap footer__grid">
        <div className="footer__brand">
          <Logo center={center} />
          <p className="footer__motto">ILM OL. O‘ZGAR. O‘ZGARTIR.</p>
          {(telegram || instagram) && (
            <div className="footer__social">
              {telegram && (
                <a href={telegram} target="_blank" rel="noopener noreferrer" aria-label="Telegram">
                  <Send size={19} aria-hidden="true" />
                </a>
              )}
              {instagram && (
                <a href={instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                  <Instagram size={19} aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>
        <nav className="footer__col" aria-label="Sayt bo‘limlari">
          <h2>Bo‘limlar</h2>
          <ul>
            {sections.map((s) => (
              <li key={s.id}>
                <Link to={`/#${s.id}`}>{s.label}</Link>
              </li>
            ))}
            <li>
              <Link to="/#ariza">Kursga yozilish</Link>
            </li>
          </ul>
        </nav>
        {listed.length > 0 && (
          <nav className="footer__col" aria-label="Kurslar">
            <h2>Kurslar</h2>
            <ul>
              {listed.map((c) => (
                <li key={c.id}>
                  <Link to={courseHref(c)}>{c.name}</Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {any && (
          <div className="footer__col">
            <h2>Aloqa</h2>
            <ul>
              {center.address && <li>{center.address}</li>}
              {center.hours && <li>{center.hours}</li>}
              {phones.map((p) => (
                <li key={p}>
                  <a href={`tel:${p}`}>{formatPhone(p)}</a>
                </li>
              ))}
              {center.email && (
                <li>
                  <a href={`mailto:${center.email}`}>{center.email}</a>
                </li>
              )}
              {telegram && (
                <li>
                  <a href={telegram} target="_blank" rel="noopener noreferrer">
                    Telegram
                  </a>
                </li>
              )}
              {instagram && (
                <li>
                  <a href={instagram} target="_blank" rel="noopener noreferrer">
                    Instagram
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <div className="wrap footer__bottom">
        <p>
          © {year} {center.name}. Barcha huquqlar himoyalangan.
        </p>
        <button type="button" className="footer__top" onClick={toTop}>
          Yuqoriga <ArrowUp size={16} aria-hidden="true" />
        </button>
      </div>
    </footer>
  )
}
