import { Link } from 'react-router-dom'
import { ArrowRight, Clock, UserRound, Wallet } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'
import { courseHref, priceText } from '../../utils/site.js'

const pad = (n) => String(n).padStart(2, '0')

/** "Dilnoza R., Aziz K. va yana 2 nafar" — at most two names on a card. */
function teacherLine(teachers) {
  const names = teachers.slice(0, 2).map((t) => t.fullName)
  const more = teachers.length - names.length
  return more > 0 ? `${names.join(', ')} va yana ${more} nafar` : names.join(', ')
}

/**
 * One course: name, description, duration, monthly price and teachers from the
 * database. "Batafsil" opens the course page; "Kursga yozilish" fills in the form.
 */
export function CourseCard({ course, index, onChoose }) {
  const href = courseHref(course)
  const price = priceText(course.monthlyPrice)
  const teachers = course.teachers ?? []
  return (
    <li className="card course" {...reveal(index % 3)}>
      <div className="course__top">
        <span className="course__index" aria-hidden="true">
          {pad(index + 1)}
        </span>
        {course.durationMonths > 0 && (
          <span className="chip">
            <Clock size={15} aria-hidden="true" /> {course.durationMonths} oy
          </span>
        )}
      </div>
      <h3 className="course__title">{course.name}</h3>
      {course.description && <p className="course__text">{course.description}</p>}
      {(price || teachers.length > 0) && (
        <dl className="course__meta">
          {price && (
            <div>
              <dt>
                <Wallet size={16} aria-hidden="true" /> Oylik to‘lov
              </dt>
              <dd className="course__price">{price}</dd>
            </div>
          )}
          {teachers.length > 0 && (
            <div>
              <dt>
                <UserRound size={16} aria-hidden="true" /> {teachers.length > 1 ? 'O‘qituvchilar' : 'O‘qituvchi'}
              </dt>
              <dd>{teacherLine(teachers)}</dd>
            </div>
          )}
        </dl>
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
    </li>
  )
}

/** Placeholder card while the courses load. */
export function CourseCardSkeleton() {
  return (
    <li className="card course is-loading">
      <span className="shimmer shimmer--short" />
      <span className="shimmer shimmer--title" />
      <span className="shimmer" />
      <span className="shimmer" />
      <span className="shimmer shimmer--short" />
    </li>
  )
}
