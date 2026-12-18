import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/admin/Sidebar.jsx'
import Header from '../components/admin/Header.jsx'
import { useMediaQuery } from '../hooks/useMediaQuery.js'

const COLLAPSE_KEY = 'ziyokor.sidebarCollapsed'

/** Shell of every admin page: sidebar, header and the page content (TZ §5). */
export default function AdminLayout() {
  const mobile = useMediaQuery('(max-width: 899px)')
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const drawerVisible = mobile && drawerOpen

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      localStorage.setItem(COLLAPSE_KEY, current ? '0' : '1')
      return !current
    })
  }

  // Phone drawer: close on Escape and stop the page behind it from scrolling.
  useEffect(() => {
    if (!drawerVisible) return undefined
    const onKey = (event) => event.key === 'Escape' && setDrawerOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('no-scroll')
    }
  }, [drawerVisible])

  return (
    <div className={`adm${!mobile && collapsed ? ' adm--collapsed' : ''}`}>
      <a className="adm-skip" href="#adm-main">
        Asosiy qismga o‘tish
      </a>
      <Sidebar
        collapsed={!mobile && collapsed}
        mobile={mobile}
        open={drawerVisible}
        onClose={() => setDrawerOpen(false)}
        onToggleCollapse={toggleCollapsed}
      />
      {drawerVisible && <div className="adm-overlay" onClick={() => setDrawerOpen(false)} aria-hidden="true" />}
      <div className="adm-main">
        <Header mobile={mobile} menuOpen={drawerVisible} onOpenMenu={() => setDrawerOpen(true)} />
        <main id="adm-main" className="adm-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
