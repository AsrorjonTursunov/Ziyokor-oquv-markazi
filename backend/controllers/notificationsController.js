import { notFound } from '../utils/AppError.js'

export function createNotificationsController({ notifications }) {
  return {
    list(req, res) {
      const { limit, offset, unread, type } = req.valid.query
      res.json(notifications.list({ limit, offset, onlyUnread: unread, type: type ?? null }))
    },
    unreadCount(req, res) {
      res.json({ unread: notifications.unreadCount() })
    },
    setRead(req, res) {
      const notification = notifications.setRead(req.valid.params.id, req.valid.body.isRead)
      if (!notification) throw notFound('Bildirishnoma topilmadi.')
      res.json({ notification, unread: notifications.unreadCount() })
    },
    markAllRead(req, res) {
      const updated = notifications.markAllRead()
      res.json({ updated, unread: 0 })
    },
  }
}
