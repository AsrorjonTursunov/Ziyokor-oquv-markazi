import { useSite } from '../context/SiteContext.jsx'
import { useCourseChoice } from '../hooks/useCourseChoice.js'
import { useDocumentMeta } from '../hooks/useDocumentMeta.js'
import { CONSULTATION, centerTitle, contactInfo } from '../utils/site.js'
import { Hero } from '../components/site/Hero.jsx'
import { About } from '../components/site/About.jsx'
import { Courses } from '../components/site/Courses.jsx'
import { Teachers } from '../components/site/Teachers.jsx'
import { Results } from '../components/site/Results.jsx'
import { Advantages } from '../components/site/Advantages.jsx'
import { Reviews } from '../components/site/Reviews.jsx'
import { Apply } from '../components/site/Apply.jsx'
import { Contact } from '../components/site/Contact.jsx'

/**
 * The home page: every block reads published content from the admin panel. Blocks
 * without content (teachers, results, reviews, contacts) are not shown at all.
 */
export default function Home() {
  const { site, status, reload } = useSite()
  const { center, courses, teachers, results, testimonials, stats } = site
  const [course, setCourse, choose] = useCourseChoice()
  const title = centerTitle(center.name)
  useDocumentMeta({
    title: `${title} — kurslar, ustozlar va natijalar`,
    description: `${title}: kurslar, o‘qituvchilar, o‘quvchilar natijalari va onlayn ariza. Bilim, tajriba va professional ustozlar yordamida maqsadlaringizga erishing.`,
  })

  return (
    <>
      <Hero center={center} courses={courses} loading={status === 'loading'} onConsult={() => choose(CONSULTATION)} />
      <About center={center} stats={stats} />
      <Courses courses={courses} teachers={teachers} status={status} onRetry={reload} onChoose={choose} />
      {teachers.length > 0 && <Teachers teachers={teachers} />}
      {results.length > 0 && <Results results={results} />}
      <Advantages />
      {testimonials.length > 0 && <Reviews testimonials={testimonials} />}
      <Apply courses={courses} course={course} onCourseChange={setCourse} phone={center.phone} />
      {contactInfo(center).any && <Contact center={center} />}
    </>
  )
}
