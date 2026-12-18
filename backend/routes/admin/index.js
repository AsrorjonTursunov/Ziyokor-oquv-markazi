import { Router } from 'express'
import dashboardRoutes from './dashboard.js'
import notificationRoutes from './notifications.js'
import searchRoutes from './search.js'

/**
 * Everything under /api/admin requires an authenticated admin (enforced in
 * routes/index.js). Each module gets its own router file here.
 */
export default function adminRoutes(deps) {
  const router = Router()
  router.use('/dashboard', dashboardRoutes(deps))
  router.use('/notifications', notificationRoutes(deps))
  router.use('/search', searchRoutes(deps))
  return router
}
