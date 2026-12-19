import { useShowMore } from '../../hooks/useShowMore.js'
import { formatScore } from '../../utils/results.js'
import { examMonth, resultSkills } from '../../utils/site.js'
import { MoreButton, Section } from './Section.jsx'

function Result({ result }) {
  const skills = resultSkills(result)
  const hasOverall = result.overall !== null && result.overall !== undefined
  // The badge shows the CEFR level; without one, the overall score.
  const badge = result.cefrLevel || (hasOverall ? formatScore(result.overall) : null)
  return (
    <li className="result">
      <div className="result__top">
        {badge && (
          <span className="result__badge" aria-label={result.cefrLevel ? `CEFR darajasi ${result.cefrLevel}` : `Umumiy ball ${badge}`}>
            {badge}
          </span>
        )}
        <div>
          <h3>{result.name}</h3>
          <p className="result__exam">{[result.examName, examMonth(result.examDate)].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      {hasOverall && result.cefrLevel && (
        <p className="result__overall">
          Umumiy natija <strong>{formatScore(result.overall)}</strong>
        </p>
      )}
      {skills.length > 0 && (
        <dl className="result__skills">
          {skills.map((s) => (
            <div key={s.key}>
              <dt>
                <abbr title={s.label}>{s.short}</abbr>
              </dt>
              <dd>{formatScore(s.value)}</dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  )
}

/** Published exam results with short names only (TZ §4, §14). Not rendered when there are none. */
export function Results({ results }) {
  const more = useShowMore(results, 8)
  return (
    <Section
      id="natijalar"
      tone="dark"
      eyebrow="Natijalar"
      title="O‘quvchilarimiz natijalari"
      lead="So‘nggi imtihon natijalari: CEFR darajasi va har bir ko‘nikma bo‘yicha ball."
      className="results"
    >
      <ul className="cards cards--4" id="result-list">
        {more.visible.map((r) => (
          <Result key={r.id} result={r} />
        ))}
      </ul>
      <MoreButton more={more} label="Barcha natijalar" controls="result-list" />
    </Section>
  )
}
