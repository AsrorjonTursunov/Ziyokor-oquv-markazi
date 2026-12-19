import { useState } from 'react'
import { useSite } from '../context/SiteContext.jsx'
import { contactInfo } from '../utils/site.js'
import { Hero } from '../components/site/Hero.jsx'
import { About } from '../components/site/About.jsx'
import { Courses } from '../components/site/Courses.jsx'
import { Teachers } from '../components/site/Teachers.jsx'
import { Results } from '../components/site/Results.jsx'
import { Reviews } from '../components/site/Reviews.jsx'
import { Apply } from '../components/site/Apply.jsx'
import { Contact } from '../components/site/Contact.jsx'

/**
 * The home page: every block reads published content from the admin panel.
 * Blocks without content (teachers, results, reviews, contacts) are not shown.
 */
export default function Home() {
  const { site, status } = useSite()
  const { center, courses, teachers, results, testimonials, stats } = site
  // The course chosen on a card, shown in the application form.
  const [course, setCourse] = useState('')

  const chooseCourse = (name) => {
    setCourse(name)
    document.getElementById('ariza')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    window.setTimeout(() => document.getElementById('apply-name')?.focus({ preventScroll: true }), 400)
  }

  return (
    <>
      <Hero center={center} />
      <About center={center} stats={stats} />
      <Courses courses={courses} loading={status === 'loading'} onChoose={chooseCourse} />
      {teachers.length > 0 && <Teachers teachers={teachers} />}
      {results.length > 0 && <Results results={results} />}
      {testimonials.length > 0 && <Reviews testimonials={testimonials} />}
      <Apply courses={courses} course={course} onCourseChange={setCourse} phone={center.phone} />
      {contactInfo(center).any && <Contact center={center} />}
    </>
  )
}
