import { Router } from 'express'
import { validate } from '../middleware/validate.js'
import { loginSchema } from '../validators/auth.js'
import { createAuthController } from '../controllers/authController.js'

/** Admin authentication (TZ §5, §19). Mounted behind the session middleware. */
export default function authRoutes({ services, limiters, config, log, requireAuth }) {
  const router = Router()
  const controller = createAuthController({ auth: services.auth, config, log })

  router.post('/login', limiters.loginByIp, limiters.loginByUsername, validate(loginSchema), controller.login)
  router.post('/logout', controller.logout)
  router.get('/me', requireAuth, controller.me)
  return router
}
