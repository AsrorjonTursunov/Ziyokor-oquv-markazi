const toNotification = (row) => ({
  id: row.id,
  type: row.type,
  priority: row.priority,
  title: row.title,
  message: row.message,
  link: row.link,
  isRead: row.is_read === 1,
  readAt: row.read_at,
  createdAt: row.created_at,
})

export function createNotificationService({ db }) {
  const statements = {
    // INSERT OR IGNORE + dedupe_key: the same automatic event is stored only once.
    insert: db.prepare(`INSERT OR IGNORE INTO notifications (type, priority, title, message, link, dedupe_key)
      VALUES (@type, @priority, @title, @message, @link, @dedupeKey)`),
    list: db.prepare(`SELECT * FROM notifications
      WHERE (@onlyUnread = 0 OR is_read = 0) AND (@type IS NULL OR type = @type)
      ORDER BY created_at DESC, id DESC LIMIT @limit OFFSET @offset`),
    count: db.prepare('SELECT COUNT(*) FROM notifications WHERE (@onlyUnread = 0 OR is_read = 0) AND (@type IS NULL OR type = @type)').pluck(),
    unreadByType: db.prepare('SELECT type, COUNT(*) AS total FROM notifications WHERE is_read = 0 GROUP BY type'),
    unread: db.prepare('SELECT COUNT(*) FROM notifications WHERE is_read = 0').pluck(),
    get: db.prepare('SELECT * FROM notifications WHERE id = ?'),
    setRead: db.prepare(`UPDATE notifications
      SET is_read = @isRead, read_at = CASE WHEN @isRead = 1 THEN CURRENT_TIMESTAMP END WHERE id = @id`),
    readAll: db.prepare('UPDATE notifications SET is_read = 1, read_at = CURRENT_TIMESTAMP WHERE is_read = 0'),
  }

  return {
    create({ type, title, message = '', link = null, priority = 'normal', dedupeKey = null }) {
      return statements.insert.run({ type, title, message, link, priority, dedupeKey }).changes === 1
    },
    list({ limit = 20, offset = 0, onlyUnread = false, type = null } = {}) {
      const params = { limit, offset, onlyUnread: onlyUnread ? 1 : 0, type }
      return {
        items: statements.list.all(params).map(toNotification),
        total: statements.count.get(params),
        unread: statements.unread.get(),
        unreadByType: Object.fromEntries(statements.unreadByType.all().map((r) => [r.type, r.total])),
      }
    },
    unreadCount: () => statements.unread.get(),
    /** Returns the updated notification, or null if it does not exist. */
    setRead(id, isRead) {
      if (statements.setRead.run({ id, isRead: isRead ? 1 : 0 }).changes === 0) return null
      return toNotification(statements.get.get(id))
    },
    markAllRead: () => statements.readAll.run().changes,
  }
}
