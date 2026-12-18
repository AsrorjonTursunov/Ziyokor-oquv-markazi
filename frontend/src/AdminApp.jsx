import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import './styles/ui.css'
import './styles/admin.css'
import { AuthProvider } from './context/AuthContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'
import { ConfirmProvider } from './context/ConfirmContext.jsx'
import AdminLayout from './layouts/AdminLayout.jsx'
import ProtectedRoute from './components/admin/ProtectedRoute.jsx'
import PageLoader from './components/ui/PageLoader.jsx'
import { ADMIN_NAV } from './layouts/adminNav.js'
import Login from './pages/admin/Login.jsx'
import Dashboard from './pages/admin/Dashboard.jsx'
import ModulePending from './pages/admin/ModulePending.jsx'
import AdminNotFound from './pages/admin/AdminNotFound.jsx'

// Design-system gallery: development only. In a production build
// import.meta.env.DEV is false, so this import and its file are dropped.
const DesignSystem = import.meta.env.DEV ? lazy(() => import('./pages/admin/DesignSystem.jsx')) : null

const pending = ADMIN_NAV.filter((item) => item.phase)
const byPath = (path) => ADMIN_NAV.find((item) => item.path === path)

/** The admin panel: a separate, protected, multi-page application (TZ §5). */
export default function AdminApp() {
  return (
    <ToastProvider>
      <AuthProvider>
        <ConfirmProvider>
          <Routes>
            <Route path="login" element={<Login />} />
            <Route
              element={
                <ProtectedRoute>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              {pending.map((item) => (
                <Route key={item.path} path={item.path.replace('/admin/', '')} element={<ModulePending item={item} />} />
              ))}
              {/* Profile pages linked from global search (built with their modules). */}
              <Route path="students/:id" element={<ModulePending item={byPath('/admin/students')} />} />
              <Route path="teachers/:id" element={<ModulePending item={byPath('/admin/teachers')} />} />
              {DesignSystem && (
                <Route
                  path="design-system"
                  element={
                    <Suspense fallback={<PageLoader />}>
                      <DesignSystem />
                    </Suspense>
                  }
                />
              )}
              <Route path="*" element={<AdminNotFound />} />
            </Route>
          </Routes>
        </ConfirmProvider>
      </AuthProvider>
    </ToastProvider>
  )
}
