import { Router } from 'express'
import { toValidationError, validate } from '../../middleware/validate.js'
import { buildReportTable, exportFileName, toPdf, toXlsx } from '../../services/reportExport.js'
import { exportQuery, reportParams, reportQueries } from '../../validators/reports.js'

// Reports (TZ §15): JSON for the page, PDF and Excel for download.

const CONTENT_TYPES = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

/**
 * The query schema depends on which report is asked for. A report has no form
 * fields to show errors beside, so the first problem becomes the message itself.
 */
const reportQuery = (req, res, next) => {
  const result = reportQueries[req.valid.params.report].safeParse(req.query ?? {})
  if (!result.success) return next(toValidationError(result.error, result.error.issues[0]?.message))
  req.valid.report = result.data
  next()
}

export default function reportRoutes({ services }) {
  const { reports, settings } = services
  const router = Router()
  const params = validate(reportParams, 'params')

  router.get('/:report', params, reportQuery, (req, res) => {
    res.json(reports.get(req.valid.params.report, req.valid.report))
  })

  router.get('/:report/export', params, reportQuery, validate(exportQuery, 'query'), async (req, res) => {
    const { report } = req.valid.params
    const { format } = req.valid.query
    const data = reports.get(report, req.valid.report)
    const model = buildReportTable(report, data)
    const meta = { centerName: settings.center().name, generatedAt: reports.generatedAt() }
    const file = format === 'pdf' ? await toPdf(model, meta) : await toXlsx(model, meta)
    res.set({
      'Content-Type': CONTENT_TYPES[format],
      'Content-Disposition': `attachment; filename="${exportFileName(model, data, format)}"`,
      'Cache-Control': 'no-store',
    })
    res.send(file)
  })

  return router
}
