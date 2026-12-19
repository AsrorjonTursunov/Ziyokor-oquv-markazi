import { Outlet } from 'react-router-dom'
import { SiteProvider, useSite } from '../context/SiteContext.jsx'
import { siteSections } from '../utils/site.js'
import { SiteHeader } from '../components/site/SiteHeader.jsx'
import { SiteFooter } from '../components/site/SiteFooter.jsx'

/** The public website (TZ §4). Styles live in site.css, scoped to .site. */
export default function PublicLayout() {
  return (
    <SiteProvider>
      <Site />
    </SiteProvider>
  )
}

function Site() {
  const { site } = useSite()
  const sections = siteSections(site)
  return (
    <div className="site">
      <a className="skip-link" href="#main">
        Asosiy mazmunga o‘tish
      </a>
      <SiteHeader center={site.center} sections={sections} phone={site.center.phone} />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <SiteFooter center={site.center} sections={sections} />
    </div>
  )
}
