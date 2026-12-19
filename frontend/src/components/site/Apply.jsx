import { Phone } from 'lucide-react'
import { formatPhone } from '../../utils/site.js'
import { WoodWall } from './Brand.jsx'
import { ApplyForm } from './ApplyForm.jsx'

/** The application section (TZ §4), set on the walnut wall from the centre's reception. */
export function Apply({ courses, course, onCourseChange, phone }) {
  return (
    <section id="ariza" className="apply" aria-labelledby="ariza-title">
      <WoodWall className="apply__wall" />
      <div className="wrap apply__grid">
        <div className="apply__intro">
          <p className="eyebrow eyebrow--light">Ariza</p>
          <h2 id="ariza-title">Ariza topshirish</h2>
          <p className="apply__lead">Ma’lumotlaringizni qoldiring, biz siz bilan bog‘lanamiz.</p>
          {phone && (
            <p className="apply__call">
              <span>Yoki qo‘ng‘iroq qiling</span>
              <a href={`tel:${phone}`}>
                <Phone size={20} aria-hidden="true" /> {formatPhone(phone)}
              </a>
            </p>
          )}
        </div>
        <ApplyForm courses={courses} course={course} onCourseChange={onCourseChange} />
      </div>
    </section>
  )
}
