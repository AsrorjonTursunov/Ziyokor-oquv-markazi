import { Router } from 'express'
import { validate } from '../../middleware/validate.js'
import { idParams } from '../../validators/common.js'
import { notificationListQuery, notificationReadBody } from '../../validators/admin.js'
import { createNotificationsController } from '../../controllers/notificationsController.js'

export default function notificationRoutes({ services }) {
  const router = Router()
  const controller = createNotificationsController({ notifications: services.notifications })
  router.get('/', validate(notificationListQuery, 'query'), controller.list)
  router.get('/unread-count', controller.unreadCount)
  router.post('/read-all', controller.markAllRead)
  router.patch('/:id', validate(idParams, 'params'), validate(notificationReadBody), controller.setRead)
  return router
}
