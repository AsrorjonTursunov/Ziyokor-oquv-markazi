import { Compass, Gem } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'
import { formatNumber } from '../../utils/format.js'
import { DEFAULT_ABOUT, paragraphs, statItems } from '../../utils/site.js'
import { Section } from './Section.jsx'

const PILLARS = [
  { key: 'approach', icon: Compass, title: 'Ta’lim yondashuvi' },
  { key: 'mission', icon: Gem, title: 'Maqsad va qadriyatlar' },
]

/**
 * "Biz haqimizda": the admin's text, the live figures from the database (if shown),
 * and the approach / mission texts from Settings — each block only when filled in.
 */
export function About({ center, stats }) {
  const [lead, ...rest] = paragraphs(center.about || DEFAULT_ABOUT)
  const figures = statItems(stats)
  const pillars = PILLARS.filter((p) => center[p.key]?.trim())
  return (
    <Section id="haqida" eyebrow="Biz haqimizda" title="Markaz haqida" className="about">
      <div className={`about__grid${figures.length ? '' : ' about__grid--single'}`}>
        <div className="about__text" {...reveal(1)}>
          <p className="about__lead">{lead}</p>
          {rest.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        {figures.length > 0 && (
          <div className="figures-block" {...reveal(2)}>
            <h3 className="figures__title" id="figures-title">
              Markaz raqamlarda
            </h3>
            <dl className="figures" aria-labelledby="figures-title">
              {figures.map((f) => (
                <div key={f.key} className="figure">
                  <dt>{f.label}</dt>
                  <dd>{formatNumber(f.value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
      {pillars.length > 0 && (
        <div className={`pillars pillars--${pillars.length}`}>
          {pillars.map(({ key, icon: Icon, title }, i) => (
            <article key={key} className="pillar" {...reveal(i)}>
              <span className="pillar__icon" aria-hidden="true">
                <Icon size={24} />
              </span>
              <h3>{title}</h3>
              {paragraphs(center[key]).map((p) => (
                <p key={p}>{p}</p>
              ))}
            </article>
          ))}
        </div>
      )}
    </Section>
  )
}
