import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Ban, Banknote, CalendarDays, HandCoins, Plus, Users, Wallet } from 'lucide-react'
import { paymentsApi } from '../../services/adminApi.js'
import { useApi } from '../../hooks/useApi.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import {
  Balance, Button, Card, DataTable, EmptyState, ErrorState, Input, Money, PageHeader, Pagination, SearchInput, Select, StatCard, StatusBadge, TabPanel, Tabs, Toolbar,
} from '../../components/ui/index.js'
import { CancelPaymentModal, PayButton, PaymentFormModal } from '../../components/admin/forms/PaymentModals.jsx'
import { formatDate, formatMoney, formatNumber, formatPeriod } from '../../utils/format.js'
import { PAYMENT_METHOD, PAYMENT_STATUS } from '../../utils/labels.js'

const DEFAULTS = { tab: 'history', page: 1, q: '', from: '', to: '', method: '', status: '', sort: 'debt' }
const PAGE_SIZE = 20
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'To‘lovlar' }]

/** /admin/payments — payments, revenue and debtors (TZ §12). */
export default function Payments() {
  useDocumentTitle('To‘lovlar')
  const [params, setParams] = useListParams(DEFAULTS)
  const [modal, setModal] = useState(null)
  const [version, setVersion] = useState(0)
  const summary = useApi((o) => paymentsApi.summary(o), [version])
  const s = summary.data

  const refresh = () => {
    setModal(null)
    setVersion((v) => v + 1)
  }

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="To‘lovlar"
        description="To‘lovlarni qabul qilish, tarix, kunlik va oylik tushum, qarzdorlar."
        actions={
          <Button icon={Plus} onClick={() => setModal({ type: 'pay' })}>
            To‘lov qabul qilish
          </Button>
        }
      />

      <section className="page-stats" aria-label="Tushum va qarzdorlik">
        <StatCard loading={summary.loading && !s} icon={CalendarDays} tone="green" label="Bugungi tushum" value={<Money value={s?.today.amount} />} hint={s ? `${s.today.count} ta to‘lov` : undefined} />
        <StatCard loading={summary.loading && !s} icon={Banknote} tone="gold" label="Oylik tushum" value={<Money value={s?.month.amount} />} hint={s ? `${formatPeriod(s.period)} · ${s.month.count} ta to‘lov` : undefined} />
        <StatCard loading={summary.loading && !s} icon={HandCoins} tone="walnut" label="Umumiy qarzdorlik" value={<Money value={s?.debt.amount} />} hint="barcha o‘quvchilar bo‘yicha" />
        <StatCard loading={summary.loading && !s} icon={Users} tone="walnut" label="Qarzdorlar" value={formatNumber(s?.debt.debtors)} hint="nafar o‘quvchi" />
      </section>
      {s?.byMethod.length > 0 && (
        <p className="method-split" aria-label="Shu oy to‘lov usullari bo‘yicha">
          {s.byMethod.map((m) => (
            <span key={m.method}>
              {PAYMENT_METHOD[m.method]}: <strong>{formatMoney(m.amount)}</strong>
            </span>
          ))}
        </p>
      )}

      <Card padded={false}>
        <div className="card-tabs">
          <Tabs
            label="To‘lovlar bo‘limlari"
            value={params.tab}
            onChange={(tab) => setParams({ tab, q: '', from: '', to: '', method: '', status: '', sort: 'debt' })}
            tabs={[
              { value: 'history', label: 'To‘lovlar tarixi' },
              { value: 'debtors', label: 'Qarzdorlar', count: s?.debt.debtors },
            ]}
          />
        </div>
        {params.tab === 'debtors' ? (
          <TabPanel value="debtors">
            <Debtors params={params} setParams={setParams} version={version} onPay={(student) => setModal({ type: 'pay', student })} />
          </TabPanel>
        ) : (
          <TabPanel value="history">
            <History params={params} setParams={setParams} version={version} onCancel={(payment) => setModal({ type: 'cancel', payment })} />
          </TabPanel>
        )}
      </Card>

      {modal?.type === 'pay' && <PaymentFormModal student={modal.student} onClose={() => setModal(null)} onSaved={refresh} />}
      {modal?.type === 'cancel' && <CancelPaymentModal payment={modal.payment} onClose={() => setModal(null)} onSaved={refresh} />}
    </>
  )
}

function History({ params, setParams, version, onCancel }) {
  const navigate = useNavigate()
  const query = { page: params.page, q: params.q, from: params.from, to: params.to, method: params.method, status: params.status, pageSize: PAGE_SIZE }
  const { data, loading, error, reload } = useApi((o) => paymentsApi.list(query, o), [query, version])
  const filtered = Boolean(params.q || params.from || params.to || params.method || params.status)

  return (
    <>
      <Toolbar>
        <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="O‘quvchi ismi yoki telefoni" label="To‘lovlarni qidirish" />
        <Input type="date" value={params.from} onChange={(e) => setParams({ from: e.target.value })} aria-label="Sanadan" title="Sanadan" className="ui-input--date" />
        <Input type="date" value={params.to} onChange={(e) => setParams({ to: e.target.value })} aria-label="Sanagacha" title="Sanagacha" className="ui-input--date" />
        <Select value={params.method} onChange={(e) => setParams({ method: e.target.value })} aria-label="To‘lov usuli bo‘yicha filtr">
          <option value="">Barcha usullar</option>
          {Object.entries(PAYMENT_METHOD).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Select>
        <Select value={params.status} onChange={(e) => setParams({ status: e.target.value })} aria-label="Holat bo‘yicha filtr">
          <option value="">Barcha holatlar</option>
          <option value="completed">Qabul qilingan</option>
          <option value="cancelled">Bekor qilingan</option>
        </Select>
      </Toolbar>
      {error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          {data && data.total > 0 && (
            <p className="list-total">
              {data.total} ta to‘lov
              {params.status !== 'cancelled' && (
                <>
                  {' '}· jami qabul qilingan: <strong>{formatMoney(data.totalAmount)}</strong>
                </>
              )}
            </p>
          )}
          <DataTable
            caption="To‘lovlar tarixi"
            loading={loading}
            rows={data?.items ?? []}
            onRowClick={(p) => navigate(`/admin/students/${p.studentId}`)}
            empty={
              filtered ? (
                <EmptyState icon={Wallet} title="Hech narsa topilmadi" description="Qidiruv yoki filtrlarni o‘zgartirib ko‘ring." />
              ) : (
                <EmptyState icon={Wallet} title="Hali to‘lov qabul qilinmagan" description="“To‘lov qabul qilish” tugmasi bilan birinchi to‘lovni kiriting." />
              )
            }
            columns={[
              { key: 'paidDate', header: 'Sana', render: (p) => <span className="nowrap">{formatDate(p.paidDate)}</span> },
              { key: 'student', header: 'O‘quvchi', primary: true, render: (p) => (<>{p.studentName}<span className="ui-sub">{p.studentPhone}</span></>) },
              {
                key: 'amount',
                header: 'Summa',
                align: 'right',
                render: (p) => <span className={`ui-amount${p.status === 'cancelled' ? ' is-struck' : ''}`}>{formatMoney(p.amount)}</span>,
              },
              { key: 'method', header: 'Usul', render: (p) => PAYMENT_METHOD[p.method] },
              { key: 'note', header: 'Izoh', render: (p) => (p.status === 'cancelled' ? <span className="ui-muted">Sabab: {p.cancelReason}</span> : p.note || '—') },
              { key: 'status', header: 'Holat', render: (p) => <StatusBadge map={PAYMENT_STATUS} value={p.status} /> },
              {
                key: 'actions',
                header: 'Amallar',
                align: 'right',
                render: (p) =>
                  p.status === 'completed' && (
                    <span className="ui-row-actions">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Ban}
                        aria-label={`${p.studentName}, ${formatMoney(p.amount)}: bekor qilish`}
                        title="Bekor qilish"
                        onClick={(e) => {
                          e.stopPropagation()
                          onCancel(p)
                        }}
                      />
                    </span>
                  ),
              },
            ]}
          />
          <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onChange={(page) => setParams({ page })} />
        </>
      )}
    </>
  )
}

function Debtors({ params, setParams, version, onPay }) {
  const navigate = useNavigate()
  const query = { page: params.page, q: params.q, sort: params.sort, pageSize: PAGE_SIZE }
  const { data, loading, error, reload } = useApi((o) => paymentsApi.debtors(query, o), [query, version])

  return (
    <>
      <Toolbar
        actions={
          <Select value={params.sort} onChange={(e) => setParams({ sort: e.target.value })} aria-label="Saralash">
            <option value="debt">Qarzi ko‘plari</option>
            <option value="name">Ism bo‘yicha</option>
          </Select>
        }
      >
        <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Ism yoki telefon raqami" label="Qarzdorlarni qidirish" />
      </Toolbar>
      {error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          <DataTable
            caption="Qarzdor o‘quvchilar"
            loading={loading}
            rows={data?.items ?? []}
            onRowClick={(d) => navigate(`/admin/students/${d.id}`)}
            empty={
              params.q ? (
                <EmptyState icon={HandCoins} title="Hech narsa topilmadi" description="Boshqa ism yoki raqam bilan qidiring." />
              ) : (
                <EmptyState icon={HandCoins} title="Qarzdor o‘quvchi yo‘q" description="Barcha hisoblangan oylar to‘langan." />
              )
            }
            columns={[
              { key: 'fullName', header: 'O‘quvchi', primary: true, render: (d) => (<>{d.fullName}<span className="ui-sub">{d.phone}</span></>) },
              {
                key: 'groups',
                header: 'Guruh',
                render: (d) =>
                  d.groups.length ? (
                    <span className="ui-chips">
                      {d.groups.map((g) => (
                        <Link key={g.id} to={`/admin/groups/${g.id}`} className="ui-chip" onClick={(e) => e.stopPropagation()}>
                          {g.name}
                        </Link>
                      ))}
                    </span>
                  ) : (
                    <span className="ui-muted">Guruhdan chiqqan</span>
                  ),
              },
              { key: 'monthly', header: 'Oylik to‘lov', align: 'right', render: (d) => <span className="ui-amount">{d.monthly ? formatMoney(d.monthly) : '—'}</span> },
              { key: 'lastPaidDate', header: 'Oxirgi to‘lov', render: (d) => <span className="nowrap">{d.lastPaidDate ? formatDate(d.lastPaidDate) : 'to‘lamagan'}</span> },
              { key: 'balance', header: 'Qarz', align: 'right', render: (d) => <Balance value={d.balance} /> },
              {
                key: 'actions',
                header: 'Amallar',
                align: 'right',
                render: (d) => (
                  <span className="ui-row-actions">
                    <PayButton label={`${d.fullName}: to‘lov qabul qilish`} onClick={() => onPay(d)} />
                  </span>
                ),
              },
            ]}
          />
          <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onChange={(page) => setParams({ page })} />
        </>
      )}
    </>
  )
}
