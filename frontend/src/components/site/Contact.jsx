import { ArrowUpRight, Clock, Instagram, Mail, MapPin, Phone, Send } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'
import { contactInfo, formatPhone, mapEmbedSrc, mapHref, mapPlace } from '../../utils/site.js'
import { Section } from './Section.jsx'

function Item({ icon: Icon, title, children }) {
  return (
    <li className="contact">
      <span className="contact__icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <div>
        <h3>{title}</h3>
        {children}
      </div>
    </li>
  )
}

/**
 * Address, phones, hours and links from Settings, with a map of the place (Google
 * Maps, loaded only when it scrolls near). Only filled fields are shown.
 */
export function Contact({ center }) {
  const { phones, telegram, instagram } = contactInfo(center)
  const place = mapPlace(center)
  return (
    <Section id="aloqa" tone="cream" eyebrow="Aloqa" title="Bizni toping" className="contacts">
      <div className={`contact-grid${place ? '' : ' contact-grid--single'}`}>
        <div className="contact-card" {...reveal()}>
          <ul className="contact-list">
            {center.address && (
              <Item icon={MapPin} title="Manzil">
                <address>{center.address}</address>
                {center.landmark && <p className="contact__muted">Mo‘ljal: {center.landmark}</p>}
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
            {center.hours && (
              <Item icon={Clock} title="Ish vaqti">
                <p>{center.hours}</p>
              </Item>
            )}
            {center.email && (
              <Item icon={Mail} title="Email">
                <a className="contact__link" href={`mailto:${center.email}`}>
                  {center.email}
                </a>
              </Item>
            )}
          </ul>
          {(telegram || instagram) && (
            <div className="contact-social">
              {telegram && (
                <a className="social-btn" href={telegram} target="_blank" rel="noopener noreferrer">
                  <Send size={18} aria-hidden="true" /> Telegram
                </a>
              )}
              {instagram && (
                <a className="social-btn" href={instagram} target="_blank" rel="noopener noreferrer">
                  <Instagram size={18} aria-hidden="true" /> Instagram
                </a>
              )}
            </div>
          )}
        </div>
        {place && (
          <figure className="map" {...reveal(1)}>
            <iframe
              title={`${center.name} xaritada`}
              src={mapEmbedSrc(place)}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
            <figcaption>
              <a className="link-arrow" href={mapHref(place)} target="_blank" rel="noopener noreferrer">
                Xaritada ochish <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </figcaption>
          </figure>
        )}
      </div>
    </Section>
  )
}
