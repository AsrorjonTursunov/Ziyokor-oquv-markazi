import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { ADMIN_NAV } from '../../layouts/adminNav.js'

/**
 * Admin sidebar (TZ §5): collapsible rail on desktop, slide-in drawer on phones.
 */
export default function Sidebar({ collapsed, mobile, open, onClose, onToggleCollapse }) {
  const firstLinkRef = useRef(null)

  // Move focus into the drawer when it opens on a phone.
  useEffect(() => {
    if (mobile && open) firstLinkRef.current?.focus()
  }, [mobile, open])

  const classes = ['adm-sidebar', collapsed && 'is-collapsed', mobile && 'is-drawer', open && 'is-open'].filter(Boolean).join(' ')

  return (
    // A closed drawer is inert: its links cannot be reached with Tab or a screen reader.
    // (React 18 needs the empty string to set the attribute.)
    <aside id="admin-sidebar" className={classes} aria-label="Asosiy menyu" inert={mobile && !open ? '' : undefined}>
      <div className="adm-sidebar__brand">
        <span className="adm-sidebar__mark" aria-hidden="true">Z</span>
        <span className="adm-sidebar__name">
          ZIYOKOR
          <small>Boshqaruv tizimi</small>
        </span>
        {mobile && (
          <button type="button" className="adm-sidebar__close" onClick={onClose} aria-label="Menyuni yopish">
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="adm-nav">
        <ul>
          {ADMIN_NAV.map((item, index) => (
            <li key={item.path}>
              <NavLink
                ref={index === 0 ? firstLinkRef : undefined}
                to={item.path}
                className={({ isActive }) => `adm-nav__link${isActive ? ' is-active' : ''}`}
                title={collapsed ? item.label : undefined}
                onClick={mobile ? onClose : undefined}
              >
                <item.icon size={20} aria-hidden="true" />
                <span className="adm-nav__label">{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {!mobile && (
        <button
          type="button"
          className="adm-sidebar__collapse"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-controls="admin-sidebar"
          title={collapsed ? 'Menyuni kengaytirish' : undefined}
        >
          {collapsed ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}
          <span className="adm-nav__label">{collapsed ? 'Kengaytirish' : 'Menyuni yig‘ish'}</span>
          {collapsed && <span className="sr-only">Menyuni kengaytirish</span>}
        </button>
      )}
    </aside>
  )
}
