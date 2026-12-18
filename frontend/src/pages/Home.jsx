import ListSection from '../components/ListSection.jsx'
import ApplyForm from '../components/ApplyForm.jsx'
import { courses, teachers, results, reviews, stats } from '../data/content.js'
export default function Home() {
  return <main>
    <div className="hero">
      <h1><span>ILM OL.</span><span>O‘ZGAR.</span><span>O‘ZGARTIR.</span></h1>
      <p>Kelajagingiz sari ishonchli qadamni Ziyokor bilan boshlang.</p>
      <div className="actions"><a className="btn" href="#ariza">Ariza topshirish</a><a className="btn ghost" href="#kurslar">Kurslarni ko‘rish</a></div>
    </div>
    <section id="haqida"><h2>Markaz haqida</h2><p>Ziyokor — ilm olib, o‘zgarishni istaganlar uchun o‘quv markazi.</p></section>
    <ListSection title="Markaz raqamlarda" items={stats} />
    <ListSection id="kurslar" title="Kurslar" items={courses} />
    <ListSection id="oqituvchilar" title="O‘qituvchilar" items={teachers} empty="Ma’lumot tez orada qo‘shiladi." />
    <ListSection id="natijalar" title="O‘quvchilar va CEFR natijalari" items={results} empty="Natijalar tez orada e’lon qilinadi." />
    <ListSection title="Ota-onalar fikrlari" items={reviews} />
    <section id="ariza" className="wood"><h2>Ariza topshirish</h2><ApplyForm /></section>
  </main>
}
