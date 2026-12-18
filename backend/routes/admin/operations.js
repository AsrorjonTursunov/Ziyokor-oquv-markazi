import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { idParams } from '../../validators/common.js'
import {
  applicationListQuery, applicationUpdateBody, attendanceHistoryQuery, attendanceReportQuery, attendanceSheetBody,
  attendanceSheetQuery, debtorListQuery, paymentBody, paymentCancelBody, paymentListQuery,
} from '../../validators/operations.js'

// Applications (TZ §13), attendance (TZ §11), payments and debt (TZ §12).

export function applicationAdminRoutes({ services }) {
  const applications = services.applications
  const router = Router()
  const params = validate(idParams, 'params')
  router.get('/', validate(applicationListQuery, 'query'), (req, res) => res.json(applications.list(req.valid.query)))
  router.get('/:id', params, (req, res) => res.json(applications.get(req.valid.params.id)))
  router.put('/:id', params, validate(applicationUpdateBody), (req, res) => {
    res.json(applications.update(req.valid.params.id, req.valid.body))
  })
  router.delete('/:id', params, (req, res) => {
    applications.remove(req.valid.params.id)
    res.json({ ok: true })
  })
  return router
}

export function attendanceRoutes({ services }) {
  const attendance = services.attendance
  const router = Router()
  router.get('/sheet', validate(attendanceSheetQuery, 'query'), (req, res) => {
    res.json(attendance.sheet(req.valid.query.groupId, req.valid.query.date))
  })
  router.put('/sheet', validate(attendanceSheetBody), (req, res) => res.json(attendance.save(req.valid.body)))
  router.delete('/sheet', validate(attendanceSheetQuery, 'query'), (req, res) => {
    res.json(attendance.removeDay(req.valid.query.groupId, req.valid.query.date))
  })
  router.get('/history', validate(attendanceHistoryQuery, 'query'), (req, res) => {
    const { groupId, from, to } = req.valid.query
    res.json(attendance.history(groupId, { from, to }))
  })
  router.get('/report', validate(attendanceReportQuery, 'query'), (req, res) => {
    res.json(attendance.report(req.valid.query.groupId, req.valid.query.period))
  })
  return router
}

export function paymentRoutes({ services }) {
  const payments = services.payments
  const router = Router()
  const params = validate(idParams, 'params')
  router.get('/', validate(paymentListQuery, 'query'), (req, res) => res.json(payments.list(req.valid.query)))
  router.get('/summary', (req, res) => res.json(payments.summary()))
  router.get('/debtors', validate(debtorListQuery, 'query'), (req, res) => res.json(payments.debtors(req.valid.query)))
  router.get('/:id', params, (req, res) => res.json(payments.get(req.valid.params.id)))
  router.post('/', validate(paymentBody), (req, res) => {
    const result = payments.create(req.valid.body, req.admin.id)
    res.status(result.duplicate ? 200 : 201).json(result)
  })
  router.post('/:id/cancel', params, validate(paymentCancelBody), (req, res) => {
    res.json(payments.cancel(req.valid.params.id, req.valid.body.reason))
  })
  return router
}
