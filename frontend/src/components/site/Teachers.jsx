import { useState } from 'react'
import { Award } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'
import { useShowMore } from '../../hooks/useShowMore.js'
import { initials } from '../../utils/format.js'
import { MoreButton, Section } from './Section.jsx'

const LONG_BIO = 200

function Teacher({ teacher, index }) {
  const [open, setOpen] = useState(false)
  const long = (teacher.bio?.length ?? 0) > LONG_BIO
  const bioId = `teacher-bio-${teacher.id}`
  return (
    <li className="card teacher" {...reveal(index % 4)}>
      <div className="teacher__portrait">
        {teacher.photoUrl ? (
          <img src={teacher.photoUrl} alt={teacher.fullName} loading="lazy" width="320" height="400" />
        ) : (
          // No photo yet: the initials on a walnut panel, never a stock picture.
          <span className="teacher__monogram wood" aria-hidden="true">
            <span className="teacher__ring">
              <span className="teacher__initials">{initials(teacher.fullName)}</span>
            </span>
          </span>
        )}
      </div>
      <div className="teacher__body">
        {teacher.specialization && <p className="teacher__role">{teacher.specialization}</p>}
        <h3>{teacher.fullName}</h3>
        {teacher.experience && (
          <p className="teacher__exp">
            <Award size={15} aria-hidden="true" />
            <span>Tajribasi:</span> {teacher.experience}
          </p>
        )}
        {teacher.bio && (
          <p id={bioId} className={`teacher__bio${long && !open ? ' is-clamped' : ''}`}>
            {teacher.bio}
          </p>
        )}
        {long && (
          <button type="button" className="link-quiet" aria-expanded={open} aria-controls={bioId} onClick={() => setOpen((v) => !v)}>
            {open ? 'Qisqartirish' : 'To‘liq o‘qish'}
          </button>
        )}
      </div>
    </li>
  )
}

/** Published, active teachers. The section is not rendered when there are none. */
export function Teachers({ teachers }) {
  const more = useShowMore(teachers, 8)
  return (
    <Section
      id="oqituvchilar"
      eyebrow="Jamoa"
      title="Bizning o‘qituvchilar"
      lead="Darslarni olib boradigan ustozlar bilan tanishing."
      head="split"
      className="teachers"
    >
      <ul className="cards cards--4" id="teacher-list">
        {more.visible.map((t, i) => (
          <Teacher key={t.id} teacher={t} index={i} />
        ))}
      </ul>
      <MoreButton more={more} label="Barcha o‘qituvchilar" controls="teacher-list" />
    </Section>
  )
}
