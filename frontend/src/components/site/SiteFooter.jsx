import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUp, Clock, Instagram, Mail, MapPin, Phone, Send } from 'lucide-react'
import { contactInfo, courseHref, formatPhone } from '../../utils/site.js'
import { Logo, WoodWall } from './Brand.jsx'

const toTop = () => window.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })

/**
 * Site footer: a short call to action, then brand, sections, courses, contacts and
 * social links. When no contact details are filled in yet, it carries the "aloqa"
 * anchor, so the menu link still leads somewhere. `applyTo` is the form to open.
 */
export function SiteFooter({ center, sections, courses, applyTo = '/#ariza' }) {
  const { phones, telegram, instagram, any } = contactInfo(center)
  const year = new Date().getFullYear()
  const listed = courses.filter((c) => c.id).slice(0, 6)
  return (
    <footer className="footer" id={any ? undefined : 'aloqa'} data-dock-hide="">
      <WoodWall panels={8} className="footer__edge" />
      <div className="wrap footer__cta">
        <div>
          <p className="footer__cta-title">Savollaringiz bormi?</p>
          <p className="footer__cta-text">Bepul konsultatsiyada sizga mos kurs va guruhni birga tanlaymiz.</p>
        </div>
        <div className="footer__cta-actions">
          {phones[0] && (
            <a className="footer__cta-phone" href={`tel:${phones[0]}`}>
              <Phone size={18} aria-hidden="true" /> {formatPhone(phones[0])}
            </a>
          )}
          <Link className="btn btn--gold" to={applyTo}>
            Ariza qoldirish <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>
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
          <div className="footer__col footer__contacts">
            <h2>Aloqa</h2>
            <ul>
              {center.address && (
                <li>
                  <MapPin size={17} aria-hidden="true" /> <span>{center.address}</span>
                </li>
              )}
              {center.hours && (
                <li>
                  <Clock size={17} aria-hidden="true" /> <span>{center.hours}</span>
                </li>
              )}
              {phones.map((p) => (
                <li key={p}>
                  <Phone size={17} aria-hidden="true" /> <a href={`tel:${p}`}>{formatPhone(p)}</a>
                </li>
              ))}
              {center.email && (
                <li>
                  <Mail size={17} aria-hidden="true" /> <a href={`mailto:${center.email}`}>{center.email}</a>
                </li>
              )}
              {telegram && (
                <li>
                  <Send size={17} aria-hidden="true" />{' '}
                  <a href={telegram} target="_blank" rel="noopener noreferrer">
                    Telegram
                  </a>
                </li>
              )}
              {instagram && (
                <li>
                  <Instagram size={17} aria-hidden="true" />{' '}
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
