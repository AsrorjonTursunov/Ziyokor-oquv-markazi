import { Router } from 'express'
import dashboardRoutes from './dashboard.js'
import notificationRoutes from './notifications.js'
import searchRoutes from './search.js'
import { courseRoutes, enrollmentRoutes, groupRoutes, studentRoutes, teacherRoutes } from './academics.js'
import { applicationAdminRoutes, attendanceRoutes, paymentRoutes } from './operations.js'
import { profileRoutes, resultRoutes, settingsRoutes, testimonialRoutes } from './content.js'
import reportRoutes from './reports.js'

/**
 * Everything under /api/admin requires an authenticated admin (enforced in
 * routes/index.js). Each module gets its own router.
 */
export default function adminRoutes(deps) {
  const router = Router()
  router.use('/dashboard', dashboardRoutes(deps))
  router.use('/notifications', notificationRoutes(deps))
  router.use('/search', searchRoutes(deps))
  router.use('/courses', courseRoutes(deps))
  router.use('/teachers', teacherRoutes(deps))
  router.use('/groups', groupRoutes(deps))
  router.use('/enrollments', enrollmentRoutes(deps))
  router.use('/students', studentRoutes(deps))
  router.use('/applications', applicationAdminRoutes(deps))
  router.use('/attendance', attendanceRoutes(deps))
  router.use('/payments', paymentRoutes(deps))
  router.use('/results', resultRoutes(deps))
  router.use('/testimonials', testimonialRoutes(deps))
  router.use('/settings', settingsRoutes(deps))
  router.use('/profile', profileRoutes(deps))
  router.use('/reports', reportRoutes(deps))
  return router
}
