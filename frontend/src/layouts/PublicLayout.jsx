import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { center } from '../data/content.js'
const links = [['', 'Bosh sahifa'], ['haqida', 'Biz haqimizda'], ['kurslar', 'Kurslar'], ['oqituvchilar', 'O‘qituvchilar'], ['natijalar', 'Natijalar'], ['aloqa', 'Aloqa']]
export default function PublicLayout() {
  const [open, setOpen] = useState(false)
  return <div className="site">
    <header className="nav">
      <a className="logo" href="/">ZIYOKOR</a>
      <button className="burger" aria-label="Menyu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <nav className={open ? 'open' : ''} onClick={() => setOpen(false)}>
        {links.map(([id, t]) => <a key={t} href={'/#' + id}>{t}</a>)}
        <a className="btn" href="/#ariza">Ariza topshirish</a>
      </nav>
    </header>
    <Outlet />
    <footer id="aloqa"><strong className="logo">ZIYOKOR</strong>
      <p>{center.address || 'Manzil tez orada qo‘shiladi.'}</p>
      {center.phone && <a href={'tel:' + center.phone}>{center.phone}</a>}
    </footer>
  </div>
}
