import { useShowMore } from '../../hooks/useShowMore.js'
import { MoreButton, Section } from './Section.jsx'

/** Parents' and students' reviews entered by the admin (TZ §4). Not rendered when there are none. */
export function Reviews({ testimonials }) {
  const more = useShowMore(testimonials, 6)
  return (
    <Section id="fikrlar" tone="sand" eyebrow="Fikrlar" title="Ota-onalar va o‘quvchilar fikri" className="reviews">
      <ul className="cards cards--3" id="review-list">
        {more.visible.map((t) => (
          <li key={t.id} className="card review">
            <figure>
              <blockquote>
                <p>{t.text}</p>
              </blockquote>
              <figcaption>
                <strong>{t.authorName}</strong>
                {t.authorRole && <span>{t.authorRole}</span>}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <MoreButton more={more} label="Barcha fikrlar" controls="review-list" />
    </Section>
  )
}
