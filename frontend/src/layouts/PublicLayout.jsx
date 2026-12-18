import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { SiteProvider, useSite } from '../context/SiteContext.jsx'
import { socialHref } from '../utils/site.js'
const links = [['', 'Bosh sahifa'], ['haqida', 'Biz haqimizda'], ['kurslar', 'Kurslar'], ['oqituvchilar', 'O‘qituvchilar'], ['natijalar', 'Natijalar'], ['aloqa', 'Aloqa']]

export default function PublicLayout() {
  return <SiteProvider><Site /></SiteProvider>
}

function Logo({ center, as: Tag = 'a' }) {
  return <Tag className="logo" {...(Tag === 'a' ? { href: '/' } : {})}>
    {center.logoUrl ? <img src={center.logoUrl} alt={center.name} height="40" /> : 'ZIYOKOR'}
  </Tag>
}

function Site() {
  const [open, setOpen] = useState(false)
  const { center } = useSite().site
  const phones = [center.phone, center.phone2].filter(Boolean)
  const telegram = socialHref(center.telegram, 'https://t.me/')
  const instagram = socialHref(center.instagram, 'https://instagram.com/')
  return <div className="site">
    <header className="nav">
      <Logo center={center} />
      <button className="burger" aria-label="Menyu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <nav className={open ? 'open' : ''} onClick={() => setOpen(false)}>
        {links.map(([id, t]) => <a key={t} href={'/#' + id}>{t}</a>)}
        <a className="btn" href="/#ariza">Ariza topshirish</a>
      </nav>
    </header>
    <Outlet />
    <footer id="aloqa">
      <Logo center={center} as="strong" />
      <address className="contacts">
        <p>{center.address || 'Manzil tez orada qo‘shiladi.'}</p>
        {center.landmark && <p>Mo‘ljal: {center.landmark}</p>}
        {center.hours && <p>Ish vaqti: {center.hours}</p>}
        {phones.length > 0 && <p>{phones.map((p) => <a key={p} href={'tel:' + p}>{p}</a>)}</p>}
        {center.email && <p><a href={'mailto:' + center.email}>{center.email}</a></p>}
        {(telegram || instagram) && <p>
          {telegram && <a href={telegram} target="_blank" rel="noopener noreferrer">Telegram</a>}
          {instagram && <a href={instagram} target="_blank" rel="noopener noreferrer">Instagram</a>}
        </p>}
      </address>
    </footer>
  </div>
}
