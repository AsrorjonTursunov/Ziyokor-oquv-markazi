import { Router } from 'express'

/** Liveness/readiness check for monitoring and deploy scripts. Reveals nothing sensitive. */
export default function healthRoutes({ db }) {
  const router = Router()
  const ping = db.prepare('SELECT 1').pluck()
  router.get('/', (req, res) => {
    ping.get()
    res.json({ status: 'ok', time: new Date().toISOString() })
  })
  return router
}
