import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, BellOff, CheckCheck, ExternalLink, HandCoins, Inbox, Mail, MailOpen, ShieldAlert, UserPlus, Wallet } from 'lucide-react'
import { notificationsApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, Tabs } from '../../components/ui/index.js'
import { formatDateTime, formatRelative } from '../../utils/format.js'
import { NOTIFICATION_TYPE } from '../../utils/labels.js'
import { announceNotifications, NOTIFICATIONS_CHANGED } from '../../utils/notificationEvents.js'

const DEFAULTS = { page: 1, status: '', type: '' }
const PAGE_SIZE = 20
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Bildirishnomalar' }]
const TYPE_ICON = { application: Inbox, payment_due: Wallet, debt: HandCoins, new_student: UserPlus, system: ShieldAlert }
const TYPES = Object.keys(NOTIFICATION_TYPE)

/** /admin/notifications — all notifications, filters, read / unread (TZ §16). */
export default function Notifications() {
  useDocumentTitle('Bildirishnomalar')
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useListParams(DEFAULTS)
  const [busy, setBusy] = useState(null)
  const query = { limit: PAGE_SIZE, offset: (params.page - 1) * PAGE_SIZE, unread: params.status === 'unread' || undefined, type: params.type || undefined }
  const { data, loading, error, reload, setData } = useApi((o) => notificationsApi.list(query, o), [query])

  // The bell marked something read: refresh quietly.
  useEffect(() => {
    const onChange = (event) => event.detail?.source !== 'page' && reload({ silent: true })
    window.addEventListener(NOTIFICATIONS_CHANGED, onChange)
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, onChange)
  }, [reload])

  const setRead = async (item, isRead) => {
    setBusy(item.id)
    try {
      const result = await notificationsApi.setRead(item.id, isRead)
      announceNotifications('page', result.unread)
      setData((d) => ({ ...d, unread: result.unread, items: d.items.map((n) => (n.id === item.id ? result.notification : n)) }))
      reload({ silent: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const open = async (item) => {
    if (!item.isRead) await setRead(item, true)
    if (item.link) navigate(item.link)
  }

  const markAll = async () => {
    try {
      await notificationsApi.markAllRead()
      announceNotifications('page', 0)
      toast.success('Barcha bildirishnomalar o‘qilgan deb belgilandi.')
      reload({ silent: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const unreadByType = data?.unreadByType ?? {}

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="Bildirishnomalar"
        description="Yangi arizalar, to‘lov muddati, qarzdorlik, yangi o‘quvchilar va tizim xabarlari."
        actions={
          <Button variant="secondary" icon={CheckCheck} onClick={markAll} disabled={!data?.unread}>
            Hammasini o‘qilgan qilish
          </Button>
        }
      />
      <Card padded={false}>
        <div className="card-tabs">
          <Tabs
            label="Bildirishnomalar holati"
            value={params.status || 'all'}
            onChange={(value) => setParams({ status: value === 'all' ? '' : value })}
            tabs={[
              { value: 'all', label: 'Barchasi' },
              { value: 'unread', label: 'O‘qilmagan', count: data?.unread },
            ]}
          />
        </div>
        <div role="tabpanel" id={`panel-${params.status || 'all'}`} aria-labelledby={`tab-${params.status || 'all'}`}>
          <div className="notif-types" role="group" aria-label="Turi bo‘yicha">
            <button type="button" aria-pressed={!params.type} onClick={() => setParams({ type: '' })}>Barcha turlar</button>
            {TYPES.map((type) => (
              <button key={type} type="button" aria-pressed={params.type === type} onClick={() => setParams({ type: params.type === type ? '' : type })}>
                {NOTIFICATION_TYPE[type]}
                {unreadByType[type] > 0 && <span className="notif-types__count">{unreadByType[type]}</span>}
              </button>
            ))}
          </div>

          {error && !data ? (
            <ErrorState message={error} onRetry={reload} />
          ) : loading && !data ? (
            <div className="notif-list">
              {[1, 2, 3].map((i) => <Skeleton key={i} height={64} />)}
            </div>
          ) : data.items.length === 0 ? (
            <EmptyState
              icon={params.status === 'unread' ? CheckCheck : BellOff}
              title={params.status === 'unread' ? 'O‘qilmagan bildirishnoma yo‘q' : 'Bildirishnoma yo‘q'}
              description={params.type ? 'Boshqa turni tanlang.' : 'Yangi ariza, to‘lov muddati va qarzdorlik haqida xabarlar shu yerda chiqadi.'}
            />
          ) : (
            <ul className="notif-list" aria-busy={loading || undefined}>
              {data.items.map((item) => {
                const Icon = TYPE_ICON[item.type] ?? Bell
                return (
                  <li key={item.id} className={`notif-item${item.isRead ? '' : ' is-unread'}`}>
                    <span className={`notif-item__icon notif-item__icon--${item.type}`} aria-hidden="true"><Icon size={18} /></span>
                    <div className="notif-item__body">
                      <p className="notif-item__title">
                        {!item.isRead && <span className="dot-new" aria-label="O‘qilmagan" />}
                        {item.title}
                        {item.priority === 'high' && <Badge tone="danger">Muhim</Badge>}
                      </p>
                      {item.message && <p className="notif-item__message">{item.message}</p>}
                      <p className="notif-item__meta">
                        {NOTIFICATION_TYPE[item.type]} · <time dateTime={item.createdAt} title={formatDateTime(item.createdAt)}>{formatRelative(item.createdAt)}</time>
                      </p>
                    </div>
                    <span className="notif-item__actions">
                      {item.link && (
                        <Button size="sm" variant="secondary" iconRight={ExternalLink} onClick={() => open(item)}>
                          Ochish
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={item.isRead ? Mail : MailOpen}
                        loading={busy === item.id}
                        onClick={() => setRead(item, !item.isRead)}
                        aria-label={`${item.title}: ${item.isRead ? 'o‘qilmagan qilish' : 'o‘qilgan qilish'}`}
                        title={item.isRead ? 'O‘qilmagan qilish' : 'O‘qilgan qilish'}
                      />
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onChange={(page) => setParams({ page })} />
        </div>
      </Card>
    </>
  )
}
