import { Link } from 'react-router-dom'
import { ArrowRight, RefreshCw, WifiOff } from 'lucide-react'
import { useShowMore } from '../../hooks/useShowMore.js'
import { teacherPhotos } from '../../utils/site.js'
import { CourseCard, CourseCardSkeleton } from './CourseCard.jsx'
import { MoreButton, Section } from './Section.jsx'

/**
 * Public courses from the database. Loading shows placeholder cards; if the server
 * cannot be reached, the static list stays with a "try again" notice; with no
 * published courses, a short note points to the application form.
 */
export function Courses({ courses, teachers, status, onRetry, onChoose }) {
  const more = useShowMore(courses, 6)
  const photos = teacherPhotos(teachers)
  return (
    <Section
      id="kurslar"
      tone="cream"
      head="split"
      eyebrow="Kurslar"
      title="Yo‘nalishingizni tanlang"
      lead="Har bir kurs haqida batafsil ma’lumot oling yoki darhol ariza qoldiring."
      className="courses"
    >
      {status === 'offline' && (
        <div className="notice" role="status">
          <WifiOff size={20} aria-hidden="true" />
          <p>Kurslar ro‘yxatini yangilab bo‘lmadi. Internet aloqasini tekshiring.</p>
          <button type="button" className="btn btn--quiet btn--sm" onClick={onRetry}>
            <RefreshCw size={16} aria-hidden="true" /> Qayta urinish
          </button>
        </div>
      )}
      {status === 'loading' ? (
        <ul className="cards cards--3" aria-hidden="true">
          {[1, 2, 3].map((i) => (
            <CourseCardSkeleton key={i} />
          ))}
        </ul>
      ) : courses.length === 0 ? (
        <div className="empty-note">
          <p>Kurslar ro‘yxati hozircha e’lon qilinmagan.</p>
          <Link className="link-arrow" to="/#ariza">
            Savolingiz bo‘lsa, ariza qoldiring <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          <ul className="cards cards--3" id="course-list">
            {more.visible.map((c, i) => (
              <CourseCard key={c.id ?? c.name} course={c} index={i} onChoose={onChoose} photos={photos} />
            ))}
          </ul>
          <MoreButton more={more} label="Barcha kurslar" controls="course-list" />
        </>
      )}
    </Section>
  )
}
