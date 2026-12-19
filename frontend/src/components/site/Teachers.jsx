import { useState } from 'react'
import { useShowMore } from '../../hooks/useShowMore.js'
import { initials } from '../../utils/format.js'
import { MoreButton, Section } from './Section.jsx'

const LONG_BIO = 220

function Teacher({ teacher }) {
  const [open, setOpen] = useState(false)
  const long = (teacher.bio?.length ?? 0) > LONG_BIO
  return (
    <li className="card teacher">
      <div className="teacher__portrait">
        {teacher.photoUrl ? (
          <img src={teacher.photoUrl} alt={teacher.fullName} loading="lazy" width="320" height="400" />
        ) : (
          // No photo yet: the initials on a walnut panel, never a stock picture.
          <span className="teacher__monogram wood" aria-hidden="true">
            <span>{initials(teacher.fullName)}</span>
          </span>
        )}
      </div>
      <div className="teacher__body">
        {teacher.specialization && <p className="teacher__role">{teacher.specialization}</p>}
        <h3>{teacher.fullName}</h3>
        {teacher.bio && <p className={`teacher__bio${long && !open ? ' is-clamped' : ''}`}>{teacher.bio}</p>}
        {long && (
          <button type="button" className="link-quiet" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? 'Qisqartirish' : 'To‘liq o‘qish'}
          </button>
        )}
      </div>
    </li>
  )
}

/** Published, active teachers (TZ §4). The section is not rendered when there are none. */
export function Teachers({ teachers }) {
  const more = useShowMore(teachers, 8)
  return (
    <Section id="oqituvchilar" eyebrow="Jamoa" title="Bizning o‘qituvchilar" className="teachers">
      <ul className="cards cards--4" id="teacher-list">
        {more.visible.map((t) => (
          <Teacher key={t.id} teacher={t} />
        ))}
      </ul>
      <MoreButton more={more} label="Barcha o‘qituvchilar" controls="teacher-list" />
    </Section>
  )
}
