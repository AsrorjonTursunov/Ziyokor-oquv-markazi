import { useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu } from 'lucide-react'
import { findNavItem } from '../../layouts/adminNav.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import { getErrorMessage } from '../../services/http.js'
import GlobalSearch from './GlobalSearch.jsx'
import NotificationBell from './NotificationBell.jsx'
import ProfileMenu from './ProfileMenu.jsx'

/** Top bar (TZ §5): page name, global search, notifications, admin profile, logout. */
export default function Header({ mobile, menuOpen, onOpenMenu }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { logout } = useAuth()
  const toast = useToast()
  const title = findNavItem(pathname)?.label ?? 'Boshqaruv'

  const handleLogout = async () => {
    try {
      await logout()
      toast.info('Tizimdan chiqdingiz.')
      navigate('/admin/login', { replace: true })
    } catch (error) {
      toast.error(getErrorMessage(error, 'Tizimdan chiqib bo‘lmadi. Qayta urinib ko‘ring.'))
    }
  }

  return (
    <header className="adm-header">
      {mobile && (
        <button type="button" className="adm-icon-btn" onClick={onOpenMenu} aria-label="Menyuni ochish" aria-controls="admin-sidebar" aria-expanded={menuOpen}>
          <Menu size={22} aria-hidden="true" />
        </button>
      )}
      <p className="adm-header__title">{title}</p>
      <div className="adm-header__tools">
        <GlobalSearch compact={mobile} />
        <NotificationBell />
        <ProfileMenu onLogout={handleLogout} />
        {!mobile && (
          <button type="button" className="adm-icon-btn adm-header__logout" onClick={handleLogout} aria-label="Chiqish" title="Chiqish">
            <LogOut size={20} aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  )
}
