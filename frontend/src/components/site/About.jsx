import { formatNumber } from '../../utils/format.js'
import { paragraphs, statItems } from '../../utils/site.js'
import { Section } from './Section.jsx'

/** "Markaz haqida" with the admin's text and, if shown, the live figures from the database. */
export function About({ center, stats }) {
  const [lead, ...rest] = paragraphs(center.about)
  const figures = statItems(stats)
  return (
    <Section id="haqida" eyebrow="Biz haqimizda" title="Markaz haqida" className="about">
      <div className={`about__grid${figures.length ? '' : ' about__grid--single'}`}>
        <div className="about__text">
          <p className="about__lead">{lead}</p>
          {rest.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        {figures.length > 0 && (
          <div className="figures-block">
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
    </Section>
  )
}
