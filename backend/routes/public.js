import { Router } from 'express'

/** Public website content (TZ §4): no session, published data only. */
export default function publicRoutes({ services }) {
  const router = Router()
  router.get('/site', (req, res) => {
    // Revalidated on every visit (ETag), so admin edits show up at once.
    res.set('Cache-Control', 'no-cache')
    res.json(services.publicSite.site())
  })
  return router
}
