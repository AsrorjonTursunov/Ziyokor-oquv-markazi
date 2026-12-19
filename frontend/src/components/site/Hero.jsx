import { Link } from 'react-router-dom'
import { ArrowRight, Clock, MapPin, MessageCircle, Phone } from 'lucide-react'
import { centerTitle, formatPhone } from '../../utils/site.js'
import { WallArt } from './Brand.jsx'

/**
 * The opening screen: the promise, the two main actions and the centre's picture.
 * Under the buttons, the real contact basics (only those the admin filled in).
 */
export function Hero({ center, onConsult }) {
  const title = centerTitle(center.name)
  const facts = [
    center.address && { key: 'address', icon: MapPin, text: center.address },
    center.hours && { key: 'hours', icon: Clock, text: center.hours },
    center.phone && { key: 'phone', icon: Phone, text: formatPhone(center.phone), href: `tel:${center.phone}` },
  ].filter(Boolean)

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap hero__grid">
        <div className="hero__text">
          <p className="eyebrow eyebrow--light hero__in" style={{ '--i': 0 }}>
            {title}
          </p>
          <h1 id="hero-title" className="hero__title hero__in" style={{ '--i': 1 }}>
            Kelajagingiz sari ilk qadamni <span className="hero__accent">ZIYOKOR</span> bilan boshlang!
          </h1>
          <p className="hero__lead hero__in" style={{ '--i': 2 }}>
            Bilim, tajriba va professional ustozlar yordamida maqsadlaringizga erishing.
          </p>
          <div className="hero__actions hero__in" style={{ '--i': 3 }}>
            <Link className="btn btn--gold btn--lg" to="/#kurslar">
              Kurslarni ko‘rish <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <button type="button" className="btn btn--outline btn--lg" onClick={onConsult}>
              <MessageCircle size={18} aria-hidden="true" /> Bepul konsultatsiya
            </button>
          </div>
          {facts.length > 0 && (
            <ul className="hero__facts hero__in" style={{ '--i': 4 }} aria-label="Asosiy ma’lumotlar">
              {facts.map(({ key, icon: Icon, text, href }) => (
                <li key={key}>
                  <Icon size={17} aria-hidden="true" />
                  {href ? <a href={href}>{text}</a> : <span>{text}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="hero__visual">
          <WallArt photoUrl={center.photoUrl} alt={title} />
          <p className="hero__motto" aria-hidden="true">
            <span>ILM OL.</span> <span>O‘ZGAR.</span> <span>O‘ZGARTIR.</span>
          </p>
        </div>
      </div>
    </section>
  )
}
