import { useState } from 'react'
import { sendApplication } from '../services/api.js'
import { useSite } from '../context/SiteContext.jsx'
const blank = { name: '', phone: '+998', course: '', note: '' }
export default function ApplyForm() {
  const [form, setForm] = useState(blank)
  const [status, setStatus] = useState({})
  const { courses } = useSite().site
  const field = (name) => ({ name, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) })
  async function submit(e) {
    e.preventDefault()
    setStatus({ type: 'busy', text: 'Yuborilmoqda…' })
    try {
      await sendApplication(form)
      setForm(blank)
      setStatus({ type: 'ok', text: 'Arizangiz qabul qilindi.' })
    } catch (err) {
      setStatus({ type: 'error', text: err.response?.data?.error || 'Yuborilmadi. Qayta urinib ko‘ring.' })
    }
  }
  return <form onSubmit={submit}>
    <label>Ism familiya<input {...field('name')} required minLength={3} maxLength={80} /></label>
    <label>Telefon raqami<input {...field('phone')} type="tel" required pattern="\+998[0-9]{9}" title="+998901234567" /></label>
    <label>Qiziqqan kurs<select {...field('course')} required><option value="">Tanlang</option>
      {courses.map((c) => <option key={c.name}>{c.name}</option>)}<option>Boshqa</option></select></label>
    <label>Izoh<textarea {...field('note')} maxLength={500} rows={3} /></label>
    <button className="btn" disabled={status.type === 'busy'}>Ariza yuborish</button>
    <p role="status" className={status.type}>{status.text}</p>
  </form>
}
