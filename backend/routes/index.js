import { Router } from 'express'
import healthRoutes from './health.js'
import applicationRoutes from './applications.js'
import publicRoutes from './public.js'
import authRoutes from './auth.js'
import adminRoutes from './admin/index.js'
import { createSessionMiddleware } from '../middleware/session.js'
import { requireAuth } from '../middleware/auth.js'

/** All /api routes. Sessions are only loaded where they are needed. */
export function createApiRouter(deps) {
  const { config, services, sessionStore } = deps
  const router = Router()
  const session = createSessionMiddleware({ config, store: sessionStore })
  const auth = requireAuth({ authService: services.auth, config })

  router.use('/health', healthRoutes(deps))
  router.use('/applications', applicationRoutes(deps))
  router.use('/public', publicRoutes(deps))
  router.use('/auth', session, authRoutes({ ...deps, requireAuth: auth }))
  router.use('/admin', session, auth, adminRoutes(deps))
  return router
}
