import { createElement } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Clock } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'
import { courseIcon } from '../../utils/courseIcon.js'
import { initials } from '../../utils/format.js'
import { courseHref, priceText } from '../../utils/site.js'

/** "Dilnoza R., Aziz K. va yana 2 nafar" — at most two names on a card. */
function teacherLine(teachers) {
  const names = teachers.slice(0, 2).map((t) => t.fullName)
  const more = teachers.length - names.length
  return more > 0 ? `${names.join(', ')} va yana ${more} nafar` : names.join(', ')
}

/** "Haftada 3 kun" (or "Haftada 2–3 kun") from the timetables of the course's groups. */
function weeklyText(schedule = []) {
  const counts = [...new Set(schedule.map((s) => s.days?.length ?? 0).filter(Boolean))].sort((a, b) => a - b)
  if (!counts.length) return ''
  return `Haftada ${counts.length > 1 ? `${counts[0]}–${counts.at(-1)}` : counts[0]} kun`
}

/**
 * One course: name, description, duration, lessons a week, teachers, monthly price —
 * all from the database. `photos` maps a teacher id to their published photo.
 * "Batafsil" opens the course page; "Kursga yozilish" fills in the form.
 */
export function CourseCard({ course, index, onChoose, photos = {} }) {
  const href = courseHref(course)
  const price = priceText(course.monthlyPrice)
  const teachers = course.teachers ?? []
  const weekly = weeklyText(course.schedule)
  return (
    <li className="card course" {...reveal(index % 3)}>
      <div className="course__top">
        <span className="course__icon" aria-hidden="true">
          {createElement(courseIcon(course.name), { size: 26, strokeWidth: 1.6 })}
        </span>
        {(course.durationMonths > 0 || weekly) && (
          <ul className="course__facts" aria-label="Kurs haqida">
            {course.durationMonths > 0 && (
              <li>
                <Clock size={15} aria-hidden="true" /> {course.durationMonths} oy
              </li>
            )}
            {weekly && (
              <li>
                <CalendarDays size={15} aria-hidden="true" /> {weekly}
              </li>
            )}
          </ul>
        )}
      </div>
      <h3 className="course__title">{course.name}</h3>
      {course.description && <p className="course__text">{course.description}</p>}
      {teachers.length > 0 && (
        <div className="course__teachers">
          <span className="avatars" aria-hidden="true">
            {teachers.slice(0, 3).map((t) =>
              photos[t.id] ? (
                <img key={t.id} src={photos[t.id]} alt="" width="34" height="34" loading="lazy" />
              ) : (
                <span key={t.id}>{initials(t.fullName)}</span>
              ),
            )}
          </span>
          <p>
            <span className="course__teachers-label">{teachers.length > 1 ? 'O‘qituvchilar' : 'O‘qituvchi'}</span>
            {teacherLine(teachers)}
          </p>
        </div>
      )}
      <div className="course__foot">
        {price && (
          <p className="course__cost">
            <span>Oylik to‘lov</span>
            <strong className="course__price">{price}</strong>
          </p>
        )}
        <div className="course__actions">
          {href && (
            <Link className="btn btn--quiet" to={href}>
              Batafsil<span className="sr-only">: {course.name}</span>
            </Link>
          )}
          <button type="button" className="btn btn--green" onClick={() => onChoose(course.name)}>
            Kursga yozilish<span className="sr-only">: {course.name}</span> <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  )
}

/** Placeholder card while the courses load. */
export function CourseCardSkeleton() {
  return (
    <li className="card course is-loading">
      <span className="shimmer shimmer--icon" />
      <span className="shimmer shimmer--title" />
      <span className="shimmer" />
      <span className="shimmer" />
      <span className="shimmer shimmer--short" />
    </li>
  )
}
