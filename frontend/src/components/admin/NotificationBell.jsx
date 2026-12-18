import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, BellOff, CheckCheck, LoaderCircle } from 'lucide-react'
import { notificationsApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useDismiss } from '../../hooks/useDismiss.js'
import { useToast } from '../../context/ToastContext.jsx'
import { formatRelative } from '../../utils/format.js'
import { NOTIFICATION_TYPE } from '../../utils/labels.js'
import { announceNotifications, NOTIFICATIONS_CHANGED } from '../../utils/notificationEvents.js'

const POLL_MS = 60_000

/** Header bell (TZ §5, §16): unread count, latest notifications, mark as read. */
export default function NotificationBell() {
  const navigate = useNavigate()
  const toast = useToast()
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [list, setList] = useState({ items: [], loading: false, error: '' })

  // Keep the badge current: poll while the tab is visible, and refresh on return.
  useEffect(() => {
    let cancelled = false
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      notificationsApi
        .unreadCount()
        .then((n) => !cancelled && setUnread(n))
        .catch(() => {})
    }
    // Changes made on the notifications page update the badge at once.
    const onChange = (event) => {
      if (event.detail?.source === 'bell') return
      if (typeof event.detail?.unread === 'number') setUnread(event.detail.unread)
      else refresh()
    }
    refresh()
    const timer = setInterval(refresh, POLL_MS)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener(NOTIFICATIONS_CHANGED, onChange)
    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener(NOTIFICATIONS_CHANGED, onChange)
    }
  }, [])

  const close = useCallback(() => setOpen(false), [])
  useDismiss(ref, open, close)

  const load = async () => {
    setList((l) => ({ ...l, loading: true, error: '' }))
    try {
      const data = await notificationsApi.list({ limit: 8 })
      setList({ items: data.items, loading: false, error: '' })
      setUnread(data.unread)
    } catch (error) {
      setList((l) => ({ ...l, loading: false, error: getErrorMessage(error) }))
    }
  }

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next) load()
  }

  const openItem = (item) => {
    if (!item.isRead) {
      setList((l) => ({ ...l, items: l.items.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)) }))
      setUnread((n) => Math.max(0, n - 1))
      notificationsApi
        .setRead(item.id, true)
        .then((r) => announceNotifications('bell', r.unread))
        .catch(() => {})
    }
    setOpen(false)
    if (item.link) navigate(item.link)
  }

  const markAll = async () => {
    try {
      await notificationsApi.markAllRead()
      setUnread(0)
      announceNotifications('bell', 0)
      setList((l) => ({ ...l, items: l.items.map((n) => ({ ...n, isRead: true })) }))
      toast.success('Barcha bildirishnomalar o‘qilgan deb belgilandi.')
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  }

  const label = unread > 0 ? `Bildirishnomalar, ${unread} ta o‘qilmagan` : 'Bildirishnomalar'

  return (
    <div ref={ref} className="adm-bell">
      <button type="button" className="adm-icon-btn" aria-label={label} aria-haspopup="true" aria-expanded={open} onClick={toggle}>
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && <span className="adm-bell__badge" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <div className="adm-popover adm-bell__panel" role="region" aria-label="So‘nggi bildirishnomalar">
          <div className="adm-bell__head">
            <strong>Bildirishnomalar</strong>
            {unread > 0 && (
              <button type="button" className="adm-link-btn" onClick={markAll}>
                <CheckCheck size={16} aria-hidden="true" /> Hammasi o‘qildi
              </button>
            )}
          </div>

          {list.loading && list.items.length === 0 && (
            <p className="adm-bell__state" role="status">
              <LoaderCircle size={16} className="spin" aria-hidden="true" /> Yuklanmoqda…
            </p>
          )}
          {list.error && <p className="adm-bell__state adm-bell__state--error">{list.error}</p>}
          {!list.loading && !list.error && list.items.length === 0 && (
            <p className="adm-bell__state">
              <BellOff size={16} aria-hidden="true" /> Bildirishnomalar yo‘q
            </p>
          )}

          {list.items.length > 0 && (
            <ul className="adm-bell__list">
              {list.items.map((item) => (
                <li key={item.id}>
                  <button type="button" className={`adm-bell__item${item.isRead ? '' : ' is-unread'}`} onClick={() => openItem(item)}>
                    <span className="adm-bell__dot" aria-hidden="true" />
                    <span className="adm-bell__text">
                      <span className="adm-bell__meta">
                        {NOTIFICATION_TYPE[item.type]} · {formatRelative(item.createdAt)}
                      </span>
                      <strong>{item.title}</strong>
                      {item.message && <small>{item.message}</small>}
                    </span>
                    {!item.isRead && <span className="sr-only">(o‘qilmagan)</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Link to="/admin/notifications" className="adm-bell__all" onClick={close}>
            Barcha bildirishnomalar
          </Link>
        </div>
      )}
    </div>
  )
}
