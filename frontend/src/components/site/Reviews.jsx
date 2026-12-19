import { Quote } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'
import { useShowMore } from '../../hooks/useShowMore.js'
import { initials } from '../../utils/format.js'
import { MoreButton, Section } from './Section.jsx'

/** Parents' and students' reviews entered by the admin (TZ §4). Not rendered when there are none. */
export function Reviews({ testimonials }) {
  const more = useShowMore(testimonials, 6)
  return (
    <Section id="fikrlar" eyebrow="Fikrlar" title="Ota-onalar va o‘quvchilar fikri" head="split" className="reviews">
      <ul className="cards cards--3" id="review-list">
        {more.visible.map((t, i) => (
          <li key={t.id} className="card review" {...reveal(i % 3)}>
            <figure>
              <Quote className="review__mark" size={34} aria-hidden="true" />
              <blockquote>
                <p>{t.text}</p>
              </blockquote>
              <figcaption>
                <span className="review__avatar" aria-hidden="true">
                  {initials(t.authorName)}
                </span>
                <span>
                  <strong>{t.authorName}</strong>
                  {t.authorRole && <span>{t.authorRole}</span>}
                </span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <MoreButton more={more} label="Barcha fikrlar" controls="review-list" />
    </Section>
  )
}
