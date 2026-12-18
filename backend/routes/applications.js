import { Router } from 'express'
import db from '../database/db.js'
const router = Router()
const hits = new Map()
router.post('/', (req, res) => {
  const now = Date.now()
  const recent = (hits.get(req.ip) || []).filter((t) => now - t < 600000)
  if (recent.length >= 10) return res.status(429).json({ error: '10 daqiqadan so‘ng qayta yuboring.' })
  hits.set(req.ip, [...recent, now])
  const [name, phone, course, note] = ['name', 'phone', 'course', 'note'].map((k) => (typeof req.body?.[k] === 'string' ? req.body[k].trim() : ''))
  if (name.length < 3 || name.length > 80 || !/^\+998\d{9}$/.test(phone) || !course || course.length > 80 || note.length > 500)
    return res.status(400).json({ error: 'Ism, telefon (+998901234567) va kursni to‘g‘ri kiriting.' })
  if (db.prepare("SELECT 1 FROM applications WHERE phone=? AND course=? AND created_at > datetime('now','-10 minutes')").get(phone, course))
    return res.status(409).json({ error: 'Bu ariza allaqachon yuborilgan.' })
  const r = db.prepare('INSERT INTO applications(name,phone,course,note) VALUES(?,?,?,?)').run(name, phone, course, note)
  res.status(201).json({ id: r.lastInsertRowid })
})
export default router
