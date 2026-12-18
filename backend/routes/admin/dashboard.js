import { Router } from 'express'
import { createDashboardController } from '../../controllers/dashboardController.js'

export default function dashboardRoutes({ services }) {
  const router = Router()
  const controller = createDashboardController({ dashboard: services.dashboard })
  router.get('/summary', controller.summary)
  return router
}
