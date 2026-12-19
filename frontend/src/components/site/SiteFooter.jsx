import { contactInfo, formatPhone } from '../../utils/site.js'
import { Logo, WoodWall } from './Brand.jsx'

/**
 * Site footer. When no contact details are filled in yet, it also carries the
 * "aloqa" anchor, so the menu link still leads somewhere.
 */
export function SiteFooter({ center, sections }) {
  const { phones, telegram, instagram, any } = contactInfo(center)
  const year = new Date().getFullYear()
  return (
    <footer className="footer" id={any ? undefined : 'aloqa'}>
      <WoodWall panels={8} className="footer__edge" />
      <div className="wrap footer__grid">
        <div className="footer__brand">
          <Logo center={center} href="/#" />
          <p className="footer__motto">ILM OL. O‘ZGAR. O‘ZGARTIR.</p>
        </div>
        <nav className="footer__nav" aria-label="Sahifa bo‘limlari">
          <h2>Bo‘limlar</h2>
          <ul>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`/#${s.id}`}>{s.label}</a>
              </li>
            ))}
            <li>
              <a href="/#ariza">Ariza topshirish</a>
            </li>
          </ul>
        </nav>
        {any && (
          <div className="footer__contact">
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
              {(telegram || instagram) && (
                <li className="footer__social">
                  {telegram && (
                    <a href={telegram} target="_blank" rel="noopener noreferrer">
                      Telegram
                    </a>
                  )}
                  {instagram && (
                    <a href={instagram} target="_blank" rel="noopener noreferrer">
                      Instagram
                    </a>
                  )}
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <div className="wrap footer__bottom">
        <p>
          © {year} {center.name}
        </p>
      </div>
    </footer>
  )
}
