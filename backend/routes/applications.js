import { Router } from 'express'
import { validate } from '../middleware/validate.js'
import { applicationSchema, APPLICATION_ERROR } from '../validators/applications.js'
import { createApplicationsController } from '../controllers/applicationsController.js'

/** Public: application form on the website (TZ §4). */
export default function applicationRoutes({ services, limiters }) {
  const router = Router()
  const controller = createApplicationsController({ applications: services.applications })
  router.post('/', limiters.applications, validate(applicationSchema, 'body', { message: APPLICATION_ERROR }), controller.submit)
  return router
}
