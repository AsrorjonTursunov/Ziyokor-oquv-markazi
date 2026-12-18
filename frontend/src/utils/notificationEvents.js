// Keeps the header bell and the notifications page in step without a page reload.
export const NOTIFICATIONS_CHANGED = 'ziyokor:notifications-changed'

/** source: 'bell' | 'page' — each side ignores its own announcements. */
export function announceNotifications(source, unread) {
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED, { detail: { source, unread } }))
}
