import { ADVANTAGES } from '../../data/advantages.js'
import { reveal } from '../../hooks/useReveal.js'
import { WoodWall } from './Brand.jsx'

/** "Nega aynan ZIYOKOR?": the five strengths as cards beside a dark intro panel. */
export function Advantages() {
  return (
    <section id="afzalliklar" className="sec sec--cream advantages" aria-labelledby="afzalliklar-title">
      <div className="wrap adv-grid">
        <div className="adv-intro" {...reveal()}>
          <p className="eyebrow eyebrow--light">Afzalliklarimiz</p>
          <h2 id="afzalliklar-title">
            Nega aynan <span>ZIYOKOR?</span>
          </h2>
          <p>O‘qish qulay, tushunarli va natijali bo‘lishi uchun e’tibor beradigan jihatlarimiz.</p>
          <WoodWall panels={4} className="adv-intro__wood" />
        </div>
        {ADVANTAGES.map(({ icon: Icon, title, text }, i) => (
          <article key={title} className="adv" {...reveal(i + 1)}>
            <div className="adv__top">
              <span className="adv__icon" aria-hidden="true">
                <Icon size={26} strokeWidth={1.75} />
              </span>
              <span className="adv__num" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
            </div>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
