import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import PageLoader from '../ui/PageLoader.jsx'

/**
 * Admin pages are rendered only for an authenticated session (TZ §19). This is a
 * convenience for the UI; the real protection is the API's requireAuth middleware.
 */
export default function ProtectedRoute({ children }) {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <PageLoader full label="Sessiya tekshirilmoqda…" />
  if (status !== 'authenticated') return <Navigate to="/admin/login" replace state={{ from: location }} />
  return children
}
