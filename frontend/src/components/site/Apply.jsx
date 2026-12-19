import { Phone } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'
import { formatPhone } from '../../utils/site.js'
import { WoodWall } from './Brand.jsx'
import { ApplyForm } from './ApplyForm.jsx'

// What happens after an application: the same steps as in the admin panel
// (a new application → a call → the student is added to a group).
const STEPS = ['Ariza qoldirasiz', 'Siz bilan bog‘lanamiz', 'Mos kurs va guruhni birga tanlaymiz']

/** The application section, set on the walnut wall from the centre's reception. */
export function Apply({ courses, course, onCourseChange, phone, title = 'Kursga yozilish' }) {
  return (
    <section id="ariza" className="apply" aria-labelledby="ariza-title" data-dock-hide="">
      <WoodWall className="apply__wall" />
      <div className="wrap apply__grid">
        <div className="apply__intro" {...reveal()}>
          <p className="eyebrow eyebrow--light">Ariza yuborish</p>
          <h2 id="ariza-title">{title}</h2>
          <p className="apply__lead">Ma’lumotlaringizni qoldiring: siz bilan bog‘lanib, savollaringizga javob beramiz. Bepul konsultatsiya uchun ham shu formani to‘ldiring.</p>
          <ol className="apply__steps">
            {STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {phone && (
            <p className="apply__call">
              <span>Yoki qo‘ng‘iroq qiling</span>
              <a href={`tel:${phone}`}>
                <Phone size={20} aria-hidden="true" /> {formatPhone(phone)}
              </a>
            </p>
          )}
        </div>
        <div {...reveal(1)}>
          <ApplyForm courses={courses} course={course} onCourseChange={onCourseChange} />
        </div>
      </div>
    </section>
  )
}
