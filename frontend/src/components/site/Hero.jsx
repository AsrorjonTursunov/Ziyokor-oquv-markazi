import { ArrowRight } from 'lucide-react'
import { centerTitle } from '../../utils/site.js'
import { WallArt } from './Brand.jsx'

/** The opening screen (TZ §4): the slogan, the promise and the two main actions. */
export function Hero({ center }) {
  const title = centerTitle(center.name)
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap hero__grid">
        <div className="hero__text">
          <p className="eyebrow eyebrow--light">{title}</p>
          <h1 id="hero-title" className="hero__title">
            <span>ILM OL.</span>
            <span>O‘ZGAR.</span>
            <span className="hero__accent">O‘ZGARTIR.</span>
          </h1>
          <p className="hero__lead">Kelajagingiz sari ishonchli qadamni Ziyokor bilan boshlang.</p>
          <div className="hero__actions">
            <a className="btn btn--gold btn--lg" href="#kurslar">
              Kurslarni ko‘rish <ArrowRight size={18} aria-hidden="true" />
            </a>
            <a className="btn btn--outline btn--lg" href="#ariza">
              Ariza topshirish
            </a>
          </div>
        </div>
        <WallArt className="hero__wall" photoUrl={center.photoUrl} alt={title} />
      </div>
    </section>
  )
}
