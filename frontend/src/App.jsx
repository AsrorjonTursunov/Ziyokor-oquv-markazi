import { Routes, Route, Navigate } from 'react-router-dom'
import PublicLayout from './layouts/PublicLayout.jsx'
import Home from './pages/Home.jsx'
export default function App() {
  return <Routes>
    <Route element={<PublicLayout />}><Route path="/" element={<Home />} /></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}
