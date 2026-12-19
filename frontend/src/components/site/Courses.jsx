import { ArrowRight, Clock } from 'lucide-react'
import { useShowMore } from '../../hooks/useShowMore.js'
import { MoreButton, Section } from './Section.jsx'

const pad = (n) => String(n).padStart(2, '0')

/** Public courses as cards; "Ariza qoldirish" fills the course in the application form. */
export function Courses({ courses, loading, onChoose }) {
  const more = useShowMore(courses, 6)
  return (
    <Section id="kurslar" tone="sand" eyebrow="Kurslar" title="Yo‘nalishingizni tanlang" className="courses">
      {loading ? (
        <ul className="cards cards--3" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <li key={i} className="card course is-loading">
              <span className="shimmer shimmer--title" />
              <span className="shimmer" />
              <span className="shimmer shimmer--short" />
            </li>
          ))}
        </ul>
      ) : courses.length === 0 ? (
        <div className="empty-note">
          <p>Kurslar ro‘yxati hozircha e’lon qilinmagan.</p>
          <a className="link-arrow" href="#ariza">
            Savolingiz bo‘lsa, ariza qoldiring <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      ) : (
        <>
          <ul className="cards cards--3" id="course-list">
            {more.visible.map((c, i) => (
              <li key={c.id ?? c.name} className="card course">
                <span className="course__index" aria-hidden="true">
                  {pad(i + 1)}
                </span>
                <h3>{c.name}</h3>
                {c.description && <p className="course__text">{c.description}</p>}
                <div className="course__foot">
                  {c.durationMonths ? (
                    <span className="chip">
                      <Clock size={15} aria-hidden="true" /> {c.durationMonths} oy
                    </span>
                  ) : (
                    <span />
                  )}
                  <button type="button" className="link-arrow" onClick={() => onChoose(c.name)}>
                    Ariza qoldirish <ArrowRight size={16} aria-hidden="true" />
                    <span className="sr-only">: {c.name}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <MoreButton more={more} label="Barcha kurslar" controls="course-list" />
        </>
      )}
    </Section>
  )
}
