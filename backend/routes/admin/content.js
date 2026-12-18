import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { idParams } from '../../validators/common.js'
import { resultBody, resultListQuery } from '../../validators/results.js'
import {
  centerSettingsBody, imageBody, passwordChangeBody, profileBody, systemSettingsBody, testimonialBody,
} from '../../validators/settings.js'
import { toPublicAdmin } from '../../services/authService.js'
import { crudRouter } from './crud.js'

// Exam results (TZ §14), settings and admin profile (TZ §17), website reviews (TZ §4).

export const resultRoutes = ({ services }) => crudRouter(services.results, { listQuery: resultListQuery, body: resultBody })

export function testimonialRoutes({ services }) {
  const testimonials = services.testimonials
  const router = Router()
  const params = validate(idParams, 'params')
  router.get('/', (req, res) => res.json({ items: testimonials.list() }))
  router.post('/', validate(testimonialBody), (req, res) => res.status(201).json(testimonials.create(req.valid.body)))
  router.put('/:id', params, validate(testimonialBody), (req, res) => res.json(testimonials.update(req.valid.params.id, req.valid.body)))
  router.delete('/:id', params, (req, res) => {
    testimonials.remove(req.valid.params.id)
    res.json({ ok: true })
  })
  return router
}

export function settingsRoutes({ services }) {
  const { settings, uploads } = services
  const router = Router()
  router.get('/', (req, res) => res.json(settings.get()))
  router.put('/center', validate(centerSettingsBody), (req, res) => res.json({ center: settings.updateCenter(req.valid.body) }))
  router.put('/system', validate(systemSettingsBody), (req, res) => res.json({ system: settings.updateSystem(req.valid.body) }))
  router.post('/logo', validate(imageBody), (req, res) => {
    const logo = uploads.saveImage(req.valid.body.image, 'logo')
    let previous
    try {
      previous = settings.setLogo(logo)
    } catch (error) {
      uploads.remove(logo)
      throw error
    }
    uploads.remove(previous)
    res.json({ center: settings.center() })
  })
  router.delete('/logo', (req, res) => {
    uploads.remove(settings.setLogo(null))
    res.json({ center: settings.center() })
  })
  return router
}

export function profileRoutes({ services, limiters }) {
  const router = Router()
  router.get('/', (req, res) => res.json({ admin: toPublicAdmin(req.admin) }))
  router.put('/', limiters.passwordCheck, validate(profileBody), async (req, res) => {
    const admin = await services.auth.updateProfile(req.admin.id, req.valid.body)
    res.json({ admin: toPublicAdmin(admin) })
  })
  router.post('/password', limiters.passwordCheck, validate(passwordChangeBody), async (req, res) => {
    const admin = await services.auth.changePassword(req.admin.id, req.valid.body)
    // Sessions on other devices now fail the version check; this one stays signed in.
    req.session.sessionVersion = admin.session_version
    services.notifications.create({
      type: 'system',
      priority: 'high',
      title: 'Parol o‘zgartirildi',
      message: 'Administrator paroli o‘zgartirildi. Boshqa qurilmalardagi sessiyalar yopildi. Agar buni siz qilmagan bo‘lsangiz, darhol parolni yangilang.',
      link: '/admin/settings?tab=security',
    })
    res.json({ ok: true })
  })
  return router
}
