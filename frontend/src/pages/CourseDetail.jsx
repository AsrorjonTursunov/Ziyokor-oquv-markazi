import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CalendarDays, Clock, Phone, RefreshCw, UserRound, Wallet } from 'lucide-react'
import { useSite } from '../context/SiteContext.jsx'
import { useCourseChoice } from '../hooks/useCourseChoice.js'
import { useDocumentMeta } from '../hooks/useDocumentMeta.js'
import { reveal } from '../hooks/useReveal.js'
import { initials } from '../utils/format.js'
import { centerTitle, courseHref, courseIdFromSlug, formatPhone, lessonTime, paragraphs, priceText, teacherPhotos } from '../utils/site.js'
import { Apply } from '../components/site/Apply.jsx'
import { CourseCard } from '../components/site/CourseCard.jsx'

/** /kurslar/:slug — one public course. The address keeps up with the course name. */
export default function CourseDetail() {
  const { slug } = useParams()
  const { site, status, reload } = useSite()
  const course = site.courses.find((c) => c.id && c.id === courseIdFromSlug(slug))

  if (!course) return status === 'loading' ? <CourseLoading /> : <CourseMissing center={site.center} offline={status === 'offline'} onRetry={reload} />
  const canonical = courseHref(course)
  if (`/kurslar/${slug}` !== canonical) return <Navigate to={canonical} replace />
  return <CourseView key={course.id} course={course} site={site} />
}

function CourseView({ course, site }) {
  const { center } = site
  const [chosen, setChosen, choose] = useCourseChoice(course.name)
  const price = priceText(course.monthlyPrice)
  // Published teacher cards (photo, experience) for the teachers named on the course.
  const teachers = course.teachers.map((t) => site.teachers.find((p) => p.id === t.id) ?? t)
  const others = site.courses.filter((c) => c.id !== course.id).slice(0, 3)
  const text = paragraphs(course.description)

  useDocumentMeta({
    title: `${course.name} — ${centerTitle(center.name)}`,
    description: course.description
      ? course.description.replace(/\s+/g, ' ').slice(0, 160)
      : `${course.name}: davomiyligi, narxi, o‘qituvchilari va dars jadvali. Onlayn ariza qoldiring.`,
  })

  return (
    <>
      <section className="course-hero" aria-labelledby="course-title" data-dock-hide="">
        <div className="wrap">
          <nav className="crumbs" aria-label="Sahifa yo‘li">
            <ol>
              <li>
                <Link to="/">Bosh sahifa</Link>
              </li>
              <li>
                <Link to="/#kurslar">Kurslar</Link>
              </li>
              <li aria-current="page">{course.name}</li>
            </ol>
          </nav>
          <h1 id="course-title" className="course-hero__title hero__in" style={{ '--i': 0 }}>
            {course.name}
          </h1>
          <ul className="course-hero__facts hero__in" style={{ '--i': 1 }}>
            {course.durationMonths > 0 && (
              <li>
                <Clock size={18} aria-hidden="true" /> {course.durationMonths} oy
              </li>
            )}
            {price && (
              <li>
                <Wallet size={18} aria-hidden="true" /> {price} / oy
              </li>
            )}
            {course.schedule.length > 0 && (
              <li>
                <CalendarDays size={18} aria-hidden="true" /> {course.schedule.length} ta dars vaqti
              </li>
            )}
          </ul>
          <div className="hero__actions hero__in" style={{ '--i': 2 }}>
            <button type="button" className="btn btn--gold btn--lg" onClick={() => choose(course.name)}>
              Kursga yozilish <ArrowRight size={18} aria-hidden="true" />
            </button>
            <Link className="btn btn--outline btn--lg" to="/#kurslar">
              <ArrowLeft size={18} aria-hidden="true" /> Barcha kurslar
            </Link>
          </div>
        </div>
      </section>

      <section className="sec sec--light course-body" aria-label="Kurs tafsilotlari">
        <div className="wrap course-body__grid">
          <div className="course-body__main">
            <div className="course-block" {...reveal()}>
              <h2>Kurs haqida</h2>
              {text.length ? (
                text.map((p) => <p key={p}>{p}</p>)
              ) : (
                <p className="muted">Kurs haqida batafsil ma’lumot olish uchun ariza qoldiring yoki qo‘ng‘iroq qiling.</p>
              )}
            </div>

            {course.schedule.length > 0 && (
              <div className="course-block" {...reveal()}>
                <h2>Dars jadvali</h2>
                <ul className="schedule">
                  {course.schedule.map((s) => {
                    const t = lessonTime(s)
                    return (
                      <li key={`${s.days.join()}-${s.startTime}`}>
                        <CalendarDays size={20} aria-hidden="true" />
                        <span className="schedule__days">{t.full}</span>
                        <span className="schedule__time">{t.time}</span>
                      </li>
                    )
                  })}
                </ul>
                <p className="muted">Mos guruh va bo‘sh o‘rinlarni ariza qoldirganingizdan keyin birga aniqlaymiz.</p>
              </div>
            )}

            {teachers.length > 0 && (
              <div className="course-block" {...reveal()}>
                <h2>{teachers.length > 1 ? 'O‘qituvchilar' : 'O‘qituvchi'}</h2>
                <ul className="mini-teachers">
                  {teachers.map((t) => (
                    <li key={t.id}>
                      <span className="mini-teachers__photo">
                        {t.photoUrl ? <img src={t.photoUrl} alt="" loading="lazy" width="72" height="72" /> : <span aria-hidden="true">{initials(t.fullName)}</span>}
                      </span>
                      <span>
                        <strong>{t.fullName}</strong>
                        {t.specialization && <span>{t.specialization}</span>}
                        {t.experience && <span>Tajribasi: {t.experience}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <aside className="course-summary" aria-label="Qisqacha" data-dock-hide="" {...reveal(1)}>
            <h2 className="sr-only">Qisqacha</h2>
            {price && (
              <p className="course-summary__price">
                <strong>{price}</strong> <span>/ oy</span>
              </p>
            )}
            <dl>
              {course.durationMonths > 0 && (
                <div>
                  <dt>
                    <Clock size={16} aria-hidden="true" /> Davomiyligi
                  </dt>
                  <dd>{course.durationMonths} oy</dd>
                </div>
              )}
              {teachers.length > 0 && (
                <div>
                  <dt>
                    <UserRound size={16} aria-hidden="true" /> O‘qituvchi
                  </dt>
                  <dd>{teachers.map((t) => t.fullName).join(', ')}</dd>
                </div>
              )}
            </dl>
            <button type="button" className="btn btn--green btn--lg btn--block" onClick={() => choose(course.name)}>
              Kursga yozilish
            </button>
            {center.phone && (
              <a className="course-summary__phone" href={`tel:${center.phone}`}>
                <Phone size={17} aria-hidden="true" /> {formatPhone(center.phone)}
              </a>
            )}
          </aside>
        </div>
      </section>

      <Apply courses={site.courses} course={chosen} onCourseChange={setChosen} phone={center.phone} />

      {others.length > 0 && (
        <section className="sec sec--cream" aria-labelledby="others-title">
          <div className="wrap">
            <header className="sec__head sec__head--split" {...reveal()}>
              <div>
                <p className="eyebrow">Kurslar</p>
                <h2 id="others-title">Boshqa kurslar</h2>
              </div>
              <Link className="link-arrow" to="/#kurslar">
                Barcha kurslar <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </header>
            <ul className="cards cards--3">
              {others.map((c, i) => (
                <CourseCard key={c.id} course={c} index={i} onChoose={choose} photos={teacherPhotos(site.teachers)} />
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  )
}

function CourseLoading() {
  return (
    <section className="course-hero" aria-busy="true" aria-label="Kurs yuklanmoqda">
      <div className="wrap">
        <span className="shimmer shimmer--dark shimmer--short" />
        <span className="shimmer shimmer--dark shimmer--hero" />
        <span className="shimmer shimmer--dark" />
      </div>
    </section>
  )
}

/** No such public course — or, if the server could not be reached, a way to try again. */
function CourseMissing({ center, offline, onRetry }) {
  const title = offline ? 'Ma’lumot yuklanmadi' : 'Kurs topilmadi'
  useDocumentMeta({ title: `${title} — ${centerTitle(center.name)}`, description: 'Bu kurs saytda e’lon qilinmagan yoki o‘chirilgan.' })
  return (
    <section className="not-found" aria-labelledby="missing-title">
      <div className="wrap not-found__inner">
        <p className="eyebrow eyebrow--light">Kurslar</p>
        <h1 id="missing-title">{title}</h1>
        <p>{offline ? 'Server bilan aloqa bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.' : 'Bu kurs saytda e’lon qilinmagan yoki o‘chirilgan bo‘lishi mumkin.'}</p>
        <div className="hero__actions">
          {offline && (
            <button type="button" className="btn btn--gold btn--lg" onClick={onRetry}>
              <RefreshCw size={18} aria-hidden="true" /> Qayta urinish
            </button>
          )}
          <Link className={`btn btn--lg ${offline ? 'btn--outline' : 'btn--gold'}`} to="/#kurslar">
            <ArrowLeft size={18} aria-hidden="true" /> Barcha kurslar
          </Link>
        </div>
      </div>
    </section>
  )
}
