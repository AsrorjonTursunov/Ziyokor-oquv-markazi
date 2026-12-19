import { Link } from 'react-router-dom'
import { ArrowRight, Clock, MapPin, MessageCircle, Phone } from 'lucide-react'
import { centerTitle, formatPhone } from '../../utils/site.js'
import { QuickApply } from './QuickApply.jsx'

/** Brings the hero card's name field into view (on phones the card sits below the text) and focuses it. */
function focusQuickForm() {
  const input = document.getElementById('quick-name')
  if (!input) return false
  const box = input.form.getBoundingClientRect()
  if (box.top < 0 || box.bottom > window.innerHeight) {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    input.form.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'center' })
  }
  input.focus({ preventScroll: true })
  return true
}

/**
 * The opening screen: the promise, the two main actions and, beside them, the quick
 * sign-up card. A centre photo uploaded in Settings ("Markaz surati") becomes the
 * background, under a green veil that keeps the text readable.
 * Under the buttons, the real contact basics (only those the admin filled in).
 */
export function Hero({ center, courses, loading, onConsult }) {
  const title = centerTitle(center.name)
  const facts = [
    center.address && { key: 'address', icon: MapPin, text: center.address },
    center.hours && { key: 'hours', icon: Clock, text: center.hours },
    center.phone && { key: 'phone', icon: Phone, text: formatPhone(center.phone), href: `tel:${center.phone}` },
  ].filter(Boolean)
  // After the card was sent it shows its thank-you; the button then opens the main form.
  const consult = () => focusQuickForm() || onConsult()

  return (
    <section className={`hero${center.photoUrl ? ' hero--photo' : ''}`} aria-labelledby="hero-title" data-dock-hide="">
      {center.photoUrl && (
        <div className="hero__media" aria-hidden="true">
          <img className="hero__photo" src={center.photoUrl} alt="" fetchpriority="high" />
        </div>
      )}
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
            <button type="button" className="btn btn--outline btn--lg" onClick={consult}>
              <MessageCircle size={18} aria-hidden="true" /> Bepul konsultatsiya
            </button>
          </div>
        </div>
        <div className="hero__card">
          <QuickApply courses={courses} loading={loading} />
        </div>
        {/* After the card in the page order, so on phones the card comes right under the buttons. */}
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
    </section>
  )
}
