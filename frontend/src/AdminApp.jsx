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
import Courses from './pages/admin/Courses.jsx'
import Teachers from './pages/admin/Teachers.jsx'
import TeacherProfile from './pages/admin/TeacherProfile.jsx'
import Groups from './pages/admin/Groups.jsx'
import GroupDetail from './pages/admin/GroupDetail.jsx'
import Students from './pages/admin/Students.jsx'
import StudentProfile from './pages/admin/StudentProfile.jsx'
import Applications from './pages/admin/Applications.jsx'
import Attendance from './pages/admin/Attendance.jsx'
import Payments from './pages/admin/Payments.jsx'
import Results from './pages/admin/Results.jsx'
import Notifications from './pages/admin/Notifications.jsx'
import Settings from './pages/admin/Settings.jsx'
import AdminNotFound from './pages/admin/AdminNotFound.jsx'

// Design-system gallery: development only. In a production build
// import.meta.env.DEV is false, so this import and its file are dropped.
const DesignSystem = import.meta.env.DEV ? lazy(() => import('./pages/admin/DesignSystem.jsx')) : null

const pending = ADMIN_NAV.filter((item) => item.phase)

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
              <Route path="students" element={<Students />} />
              <Route path="students/:id" element={<StudentProfile />} />
              <Route path="teachers" element={<Teachers />} />
              <Route path="teachers/:id" element={<TeacherProfile />} />
              <Route path="courses" element={<Courses />} />
              <Route path="groups" element={<Groups />} />
              <Route path="groups/:id" element={<GroupDetail />} />
              <Route path="applications" element={<Applications />} />
              <Route path="attendance" element={<Attendance />} />
              <Route path="payments" element={<Payments />} />
              <Route path="results" element={<Results />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="settings" element={<Settings />} />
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
