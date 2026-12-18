import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { searchQuery } from '../../validators/admin.js'
import { createSearchController } from '../../controllers/searchController.js'

export default function searchRoutes({ services }) {
  const router = Router()
  const controller = createSearchController({ search: services.search })
  router.get('/', validate(searchQuery, 'query'), controller.search)
  return router
}
