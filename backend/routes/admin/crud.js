import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { idParams } from '../../validators/common.js'
import { createCrudController } from '../../controllers/crudController.js'

/**
 * Standard REST routes for one module:
 *   GET / (list) · GET /options · GET /:id · POST / · PUT /:id · DELETE /:id
 * `extend(router, controller)` adds module-specific routes before /:id.
 */
export function crudRouter(service, { listQuery, optionsQuery, body, extend } = {}) {
  const router = Router()
  const controller = createCrudController(service)
  const params = validate(idParams, 'params')

  router.get('/', validate(listQuery, 'query'), controller.list)
  if (service.options) router.get('/options', ...(optionsQuery ? [validate(optionsQuery, 'query')] : []), controller.options)
  extend?.(router, { controller, params })
  router.get('/:id', params, controller.get)
  router.post('/', validate(body), controller.create)
  router.put('/:id', params, validate(body), controller.update)
  router.delete('/:id', params, controller.remove)
  return router
}
