import { ArrowUpRight, Clock, Instagram, Mail, MapPin, Phone, Send } from 'lucide-react'
import { contactInfo, formatPhone, mapHref } from '../../utils/site.js'
import { Section } from './Section.jsx'

function Item({ icon: Icon, title, children }) {
  return (
    <li className="card contact">
      <span className="contact__icon" aria-hidden="true">
        <Icon size={22} />
      </span>
      <div>
        <h3>{title}</h3>
        {children}
      </div>
    </li>
  )
}

/** Address and contacts entered in Settings. Only filled fields are shown; nothing is made up. */
export function Contact({ center }) {
  const { phones, telegram, instagram } = contactInfo(center)
  return (
    <Section id="aloqa" eyebrow="Aloqa" title="Bizni toping" className="contacts">
      <ul className="cards cards--3">
        {center.address && (
          <Item icon={MapPin} title="Manzil">
            <address>{center.address}</address>
            {center.landmark && <p className="contact__muted">Mo‘ljal: {center.landmark}</p>}
            <a className="link-arrow" href={mapHref(center.address)} target="_blank" rel="noopener noreferrer">
              Xaritada ochish <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </Item>
        )}
        {center.hours && (
          <Item icon={Clock} title="Ish vaqti">
            <p>{center.hours}</p>
          </Item>
        )}
        {phones.length > 0 && (
          <Item icon={Phone} title="Telefon">
            {phones.map((p) => (
              <a key={p} className="contact__big" href={`tel:${p}`}>
                {formatPhone(p)}
              </a>
            ))}
          </Item>
        )}
        {center.email && (
          <Item icon={Mail} title="Email">
            <a className="contact__link" href={`mailto:${center.email}`}>
              {center.email}
            </a>
          </Item>
        )}
        {telegram && (
          <Item icon={Send} title="Telegram">
            <a className="contact__link" href={telegram} target="_blank" rel="noopener noreferrer">
              {center.telegram}
            </a>
          </Item>
        )}
        {instagram && (
          <Item icon={Instagram} title="Instagram">
            <a className="contact__link" href={instagram} target="_blank" rel="noopener noreferrer">
              {center.instagram}
            </a>
          </Item>
        )}
      </ul>
    </Section>
  )
}
