import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Banknote, BellOff, CalendarDays, ChartColumn, CheckCheck, Clock, GraduationCap,
  HandCoins, Inbox, MapPin, Presentation, RefreshCw, UserCheck, UsersRound,
} from 'lucide-react'
import { dashboardApi, notificationsApi } from '../../services/adminApi.js'
import { useApi } from '../../hooks/useApi.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { useToast } from '../../context/ToastContext.jsx'
import {
  Badge, Button, Card, DataTable, EmptyState, ErrorState, Money, PageHeader, Skeleton, StatCard,
} from '../../components/ui/index.js'
import { formatDate, formatLongDate, formatMoney, formatNumber, formatRelative } from '../../utils/format.js'
import { APPLICATION_STATUS, NOTIFICATION_TYPE, PAYMENT_METHOD } from '../../utils/labels.js'

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Dashboard' }]

// TZ §6 charts. They are built together with the reports module.
const CHARTS = ['Oylik daromad', 'O‘quvchilar soni o‘zgarishi', 'Davomat statistikasi', 'Kurslar bo‘yicha o‘quvchilar']

function ListSkeleton({ rows = 3 }) {
  return (
    <div className="dash-skeleton">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i}>
          <Skeleton width="55%" />
          <Skeleton width="30%" height={12} />
        </div>
      ))}
    </div>
  )
}

/** /admin/dashboard (TZ §6). Every figure comes from the live database. */
export default function Dashboard() {
  useDocumentTitle('Dashboard')
  const navigate = useNavigate()
  const toast = useToast()
  const { admin } = useAuth()
  const { data, loading, error, reload } = useApi((options) => dashboardApi.summary(options))
  const [refreshing, setRefreshing] = useState(false)

  const refresh = async () => {
    setRefreshing(true)
    const fresh = await reload({ silent: true })
    setRefreshing(false)
    if (fresh) toast.success('Ma’lumotlar yangilandi.')
    else toast.error('Yangilab bo‘lmadi. Qayta urinib ko‘ring.')
  }

  const firstName = (admin.fullName || admin.username).split(' ')[0]
  const header = (
    <PageHeader
      breadcrumbs={BREADCRUMBS}
      title="Dashboard"
      description={data ? `Xush kelibsiz, ${firstName}. Bugun ${formatLongDate(data.date).toLowerCase()}.` : `Xush kelibsiz, ${firstName}.`}
      actions={
        <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={refresh} disabled={loading}>
          Yangilash
        </Button>
      }
    />
  )

  if (error && !data) {
    return (
      <>
        {header}
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      </>
    )
  }

  const stats = data?.stats
  const month = data ? MONTHS[Number(data.period.slice(5, 7)) - 1] : ''
  const activeShare = stats?.totalStudents ? Math.round((stats.activeStudents / stats.totalStudents) * 100) : null

  const openNotification = (n) => {
    notificationsApi.setRead(n.id, true).catch(() => {})
    if (n.link) navigate(n.link)
  }

  return (
    <div className="dash">
      {header}

      <section className="dash-stats" aria-label="Asosiy ko‘rsatkichlar">
        <StatCard loading={loading} icon={GraduationCap} label="Jami o‘quvchilar" value={formatNumber(stats?.totalStudents)} hint="ro‘yxatdagi barcha o‘quvchilar" />
        <StatCard loading={loading} icon={UserCheck} label="Faol o‘quvchilar" value={formatNumber(stats?.activeStudents)} hint={activeShare === null ? 'hozircha o‘quvchi yo‘q' : `jami o‘quvchilarning ${activeShare}%`} />
        <StatCard loading={loading} icon={Presentation} label="O‘qituvchilar" value={formatNumber(stats?.teachers)} hint="faol o‘qituvchilar" />
        <StatCard loading={loading} icon={UsersRound} label="Guruhlar" value={formatNumber(stats?.groups)} hint="faol guruhlar" />
        <StatCard loading={loading} icon={Banknote} tone="gold" label="Oylik tushum" value={<Money value={stats?.monthlyRevenue} />} hint={month ? `${month} oyida qabul qilingan` : undefined} />
        <StatCard loading={loading} icon={HandCoins} tone="walnut" label="Qarzdorlik" value={<Money value={stats?.totalDebt} />} hint={stats ? `${formatNumber(stats.debtors)} nafar qarzdor` : undefined} />
        <StatCard loading={loading} icon={Inbox} tone="gold" label="Yangi arizalar" value={formatNumber(stats?.newApplications)} hint="ko‘rib chiqilmagan" />
      </section>

      <Card
        title="Statistik grafiklar"
        description="Grafiklar hisobotlar moduli bilan birga qo‘shiladi va shu ma’lumotlardan chiziladi."
        actions={<Badge tone="neutral">6-bosqich</Badge>}
      >
        <ul className="dash-charts">
          {CHARTS.map((title) => (
            <li key={title}>
              <ChartColumn size={20} aria-hidden="true" />
              <span>{title}</span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="dash-grid">
        <div className="dash-col">
        <Card title="Bugungi darslar" description={data ? formatDate(data.date) : undefined}>
          {loading ? (
            <ListSkeleton />
          ) : data.todayLessons.length === 0 ? (
            <EmptyState compact icon={CalendarDays} title="Bugun dars yo‘q" description="Guruhlar va dars jadvali kiritilgach, bugungi darslar shu yerda ko‘rinadi." />
          ) : (
            <ul className="dash-lessons">
              {data.todayLessons.map((lesson) => (
                <li key={lesson.id}>
                  <span className="dash-lessons__time">
                    <Clock size={15} aria-hidden="true" /> {lesson.startTime}–{lesson.endTime}
                  </span>
                  <span className="dash-lessons__main">
                    <Link className="dash-link" to={`/admin/groups/${lesson.id}`}>{lesson.name}</Link>
                    <small>
                      {lesson.courseName}
                      {lesson.teacherName ? ` · ${lesson.teacherName}` : ' · o‘qituvchi tayinlanmagan'}
                    </small>
                  </span>
                  <span className="dash-lessons__meta">
                    <UsersRound size={15} aria-hidden="true" /> {lesson.studentCount}
                    {lesson.room && (
                      <>
                        <MapPin size={15} aria-hidden="true" /> {lesson.room}
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Yangi arizalar"
          padded={false}
          actions={
            <Link className="ui-card__link" to="/admin/applications">
              Barchasi
            </Link>
          }
        >
          <DataTable
            caption="Ko‘rib chiqilmagan arizalar"
            loading={loading}
            skeletonRows={3}
            rows={data?.recentApplications ?? []}
            onRowClick={(row) => navigate(`/admin/applications?id=${row.id}`)}
            empty={<EmptyState compact icon={Inbox} title="Yangi ariza yo‘q" description="Saytdan yuborilgan arizalar shu yerda paydo bo‘ladi." />}
            columns={[
              { key: 'name', header: 'Ism familiya', primary: true },
              { key: 'phone', header: 'Telefon', render: (r) => <span className="nowrap">{r.phone}</span> },
              { key: 'courseName', header: 'Kurs' },
              { key: 'status', header: 'Holat', render: (r) => <Badge tone={APPLICATION_STATUS[r.status].tone}>{APPLICATION_STATUS[r.status].label}</Badge> },
              { key: 'createdAt', header: 'Yuborilgan', render: (r) => <span className="nowrap">{formatRelative(r.createdAt)}</span> },
            ]}
          />
        </Card>

        </div>
        <div className="dash-col">
        <Card title="Muhim bildirishnomalar">
          {loading ? (
            <ListSkeleton />
          ) : data.notifications.length === 0 ? (
            <EmptyState compact icon={BellOff} title="Yangi bildirishnoma yo‘q" />
          ) : (
            <ul className="dash-notes">
              {data.notifications.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => openNotification(n)} className={n.priority === 'high' ? 'is-high' : undefined}>
                    <span className="dash-notes__meta">
                      {NOTIFICATION_TYPE[n.type]} · {formatRelative(n.createdAt)}
                    </span>
                    <strong>{n.title}</strong>
                    {n.message && <small>{n.message}</small>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="So‘nggi to‘lovlar"
          actions={
            <Link className="ui-card__link" to="/admin/payments">
              Barchasi
            </Link>
          }
        >
          {loading ? (
            <ListSkeleton />
          ) : data.recentPayments.length === 0 ? (
            <EmptyState compact icon={Banknote} title="Hali to‘lov qabul qilinmagan" />
          ) : (
            <ul className="dash-money">
              {data.recentPayments.map((p) => (
                <li key={p.id}>
                  <span>
                    <Link className="dash-link" to={`/admin/students/${p.studentId}`}>{p.studentName}</Link>
                    <small>
                      {PAYMENT_METHOD[p.method]} · {formatDate(p.paidDate, { withYear: false })}
                    </small>
                  </span>
                  <span className="dash-money__amount">{formatMoney(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Qarzdorlar"
          actions={
            <Link className="ui-card__link" to="/admin/payments?tab=debtors">
              Barchasi
            </Link>
          }
        >
          {loading ? (
            <ListSkeleton />
          ) : data.debtors.length === 0 ? (
            <EmptyState compact icon={CheckCheck} title="Qarzdor o‘quvchilar yo‘q" />
          ) : (
            <ul className="dash-money">
              {data.debtors.map((d) => (
                <li key={d.id}>
                  <span>
                    <Link className="dash-link" to={`/admin/students/${d.id}`}>{d.fullName}</Link>
                    <small>{d.phone}</small>
                  </span>
                  <span className="dash-money__amount dash-money__amount--debt">{formatMoney(d.debt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        </div>
      </div>
    </div>
  )
}
