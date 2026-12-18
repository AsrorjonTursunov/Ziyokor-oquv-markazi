import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ExternalLink, LogOut, Settings } from 'lucide-react'
import { useAuth } from '../../context/AuthContext.jsx'
import { useDismiss } from '../../hooks/useDismiss.js'
import { formatDateTime, initials } from '../../utils/format.js'

/** Admin profile in the header (TZ §5): name, last login, settings, website, logout. */
export default function ProfileMenu({ onLogout }) {
  const { admin } = useAuth()
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  const name = admin.fullName || admin.username

  return (
    <div ref={ref} className="adm-profile">
      <button type="button" className="adm-profile__button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="adm-avatar" aria-hidden="true">{initials(name)}</span>
        <span className="adm-profile__name">
          {name}
          <small>Administrator</small>
        </span>
        <ChevronDown size={16} className="adm-profile__chevron" aria-hidden="true" />
        <span className="sr-only">Profil menyusi</span>
      </button>

      {open && (
        <div className="adm-popover adm-menu" role="menu">
          <div className="adm-menu__head">
            <strong>{name}</strong>
            <span>@{admin.username}</span>
            {admin.lastLoginAt && <span>Oxirgi kirish: {formatDateTime(admin.lastLoginAt)}</span>}
          </div>
          <Link role="menuitem" to="/admin/settings" onClick={close}>
            <Settings size={18} aria-hidden="true" /> Sozlamalar
          </Link>
          <a role="menuitem" href="/" target="_blank" rel="noopener noreferrer" onClick={close}>
            <ExternalLink size={18} aria-hidden="true" /> Saytni ochish
          </a>
          <button
            type="button"
            role="menuitem"
            className="adm-menu__danger"
            onClick={() => {
              close()
              onLogout()
            }}
          >
            <LogOut size={18} aria-hidden="true" /> Chiqish
          </button>
        </div>
      )}
    </div>
  )
}
