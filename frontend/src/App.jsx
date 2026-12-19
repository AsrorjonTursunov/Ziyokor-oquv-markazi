import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import PublicLayout from './layouts/PublicLayout.jsx'
import Home from './pages/Home.jsx'
import CourseDetail from './pages/CourseDetail.jsx'
import NotFound from './pages/NotFound.jsx'
import PageLoader from './components/ui/PageLoader.jsx'

// The admin panel is a separate bundle: website visitors never download it.
const AdminApp = lazy(() => import('./AdminApp.jsx'))

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<PageLoader full />}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/kurslar/:slug" element={<CourseDetail />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
