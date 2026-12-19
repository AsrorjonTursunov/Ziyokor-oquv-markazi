import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { RefreshCw, WifiOff } from 'lucide-react'
import { SiteProvider, useSite } from '../context/SiteContext.jsx'
import { useReveal } from '../hooks/useReveal.js'
import { useScrollToHash } from '../hooks/useScrollToHash.js'
import { contactInfo, siteSections } from '../utils/site.js'
import { InfoBar, SiteHeader } from '../components/site/SiteHeader.jsx'
import { MobileDock } from '../components/site/MobileDock.jsx'
import { SiteFooter } from '../components/site/SiteFooter.jsx'

/** The public website (TZ §4). Styles live in site.css, scoped to .site. */
export default function PublicLayout() {
  return (
    <SiteProvider>
      <Site />
    </SiteProvider>
  )
}

// Pages with their own application form: the header button scrolls to it.
const hasForm = (pathname) => pathname === '/' || pathname.startsWith('/kurslar/')

function Site() {
  const { site, status, reload } = useSite()
  const { pathname } = useLocation()
  const rootRef = useRef(null)
  const sections = siteSections(site)
  const applyTo = `${hasForm(pathname) ? pathname : '/'}#ariza`
  useReveal(rootRef)
  useScrollToHash()
  useOrganizationData(site.center, status)

  return (
    <div className="site" ref={rootRef}>
      <a className="skip-link" href="#main">
        Asosiy mazmunga o‘tish
      </a>
      <InfoBar center={site.center} />
      <SiteHeader center={site.center} sections={sections} applyTo={applyTo} />
      {status === 'offline' && (
        <div className="offline-bar" role="status">
          <div className="wrap">
            <WifiOff size={18} aria-hidden="true" />
            <span>Server bilan aloqa yo‘q: sayt ma’lumotlari to‘liq emas.</span>
            <button type="button" onClick={reload}>
              <RefreshCw size={15} aria-hidden="true" /> Qayta urinish
            </button>
          </div>
        </div>
      )}
      <main id="main" tabIndex={-1}>
        {/* A new page fades in; changing only the #section does not re-mount it. */}
        <div key={pathname} className="page">
          <Outlet />
        </div>
      </main>
      <SiteFooter center={site.center} sections={sections} courses={site.courses} applyTo={applyTo} />
      <MobileDock center={site.center} applyTo={applyTo} />
    </div>
  )
}

/**
 * schema.org details for search engines, built only from what the admin entered
 * (name, phone, address, email, social links, logo). Nothing is added when offline.
 */
function useOrganizationData(center, status) {
  useEffect(() => {
    if (status !== 'ready') return undefined
    const { phones, telegram, instagram } = contactInfo(center)
    const data = {
      '@context': 'https://schema.org',
      '@type': 'EducationalOrganization',
      name: center.name,
      url: window.location.origin,
      ...(center.logoUrl && { logo: new URL(center.logoUrl, window.location.origin).href }),
      ...(phones[0] && { telephone: phones[0] }),
      ...(center.email && { email: center.email }),
      ...(center.address && { address: { '@type': 'PostalAddress', streetAddress: center.address, addressCountry: 'UZ' } }),
      ...((telegram || instagram) && { sameAs: [telegram, instagram].filter(Boolean) }),
    }
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.textContent = JSON.stringify(data)
    document.head.appendChild(script)
    return () => script.remove()
  }, [center, status])
}
