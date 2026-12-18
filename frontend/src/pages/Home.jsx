import ListSection from '../components/ListSection.jsx'
import ApplyForm from '../components/ApplyForm.jsx'
import { useSite } from '../context/SiteContext.jsx'
import { courseItems, resultItems, reviewItems, statItems, teacherItems } from '../utils/site.js'

const ABOUT = 'Ziyokor — ilm olib, o‘zgarishni istaganlar uchun o‘quv markazi.'

export default function Home() {
  const { site } = useSite()
  return <main>
    <div className="hero">
      <h1><span>ILM OL.</span><span>O‘ZGAR.</span><span>O‘ZGARTIR.</span></h1>
      <p>Kelajagingiz sari ishonchli qadamni Ziyokor bilan boshlang.</p>
      <div className="actions"><a className="btn" href="#ariza">Ariza topshirish</a><a className="btn ghost" href="#kurslar">Kurslarni ko‘rish</a></div>
    </div>
    <section id="haqida"><h2>Markaz haqida</h2><p className="about">{site.center.about || ABOUT}</p></section>
    <ListSection title="Markaz raqamlarda" items={statItems(site.stats)} className="stats" />
    <ListSection id="kurslar" title="Kurslar" items={courseItems(site.courses)} empty="Kurslar ro‘yxati tez orada qo‘shiladi." />
    <ListSection id="oqituvchilar" title="O‘qituvchilar" items={teacherItems(site.teachers)} empty="Ma’lumot tez orada qo‘shiladi." />
    <ListSection id="natijalar" title="O‘quvchilar va CEFR natijalari" items={resultItems(site.results)} empty="Natijalar tez orada e’lon qilinadi." />
    <ListSection title="Ota-onalar fikrlari" items={reviewItems(site.testimonials)} />
    <section id="ariza" className="wood"><h2>Ariza topshirish</h2><ApplyForm /></section>
  </main>
}
