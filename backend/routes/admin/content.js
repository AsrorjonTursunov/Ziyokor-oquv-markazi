import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { idParams } from '../../validators/common.js'
import { resultBody, resultListQuery } from '../../validators/results.js'
import {
  centerSettingsBody, imageBody, passwordChangeBody, profileBody, systemSettingsBody, testimonialBody,
} from '../../validators/settings.js'
import { toPublicAdmin } from '../../services/authService.js'
import { CENTER_IMAGES } from '../../services/settingsService.js'
import { crudRouter } from './crud.js'

// Exam results (TZ §14), settings and admin profile (TZ §17), website reviews (TZ §4).

export const resultRoutes = ({ services }) =>
  crudRouter(services.results, {
    listQuery: resultListQuery,
    body: resultBody,
    // Certificate photo shown with a published result on the website.
    extend: (router, { params }) => {
      router.post('/:id/certificate', params, validate(imageBody), (req, res) => {
        res.json(services.results.setCertificate(req.valid.params.id, req.valid.body.image))
      })
      router.delete('/:id/certificate', params, (req, res) => res.json(services.results.removeCertificate(req.valid.params.id)))
    },
  })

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
  // POST/DELETE /logo and /photo: the new file is saved first, the old one removed after.
  for (const key of Object.keys(CENTER_IMAGES)) {
    router.post(`/${key}`, validate(imageBody), (req, res) => {
      const file = uploads.saveImage(req.valid.body.image, key)
      let previous
      try {
        previous = settings.setImage(key, file)
      } catch (error) {
        uploads.remove(file)
        throw error
      }
      uploads.remove(previous)
      res.json({ center: settings.center() })
    })
    router.delete(`/${key}`, (req, res) => {
      uploads.remove(settings.setImage(key, null))
      res.json({ center: settings.center() })
    })
  }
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
