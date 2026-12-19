import { useState } from 'react'
import { useTabParam } from '../../hooks/useTabParam.js'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Award, Ban, Banknote, CalendarCheck, CalendarDays, HandCoins, LogOut, Pencil, Phone, Power, SlidersHorizontal, Trash2, UserPlus, UsersRound, Wallet,
} from 'lucide-react'
import { studentsApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import {
  Balance, Button, Card, DataTable, EmptyState, ErrorState, InfoList, Money, PageHeader, Skeleton, StatCard, StatusBadge, TabPanel, Tabs,
} from '../../components/ui/index.js'
import StudentFormModal from '../../components/admin/forms/StudentFormModal.jsx'
import { EnrollModal, EnrollmentTermsModal, LeaveGroupModal } from '../../components/admin/forms/EnrollmentModals.jsx'
import { CancelPaymentModal, PaymentFormModal } from '../../components/admin/forms/PaymentModals.jsx'
import ResultFormModal from '../../components/admin/forms/ResultFormModal.jsx'
import { formatScore } from '../../utils/results.js'
import { resultMark, resultTitle } from '../../utils/labels.js'
import { formatDate, formatDiscount, formatMoney, formatPeriod, formatSchedule } from '../../utils/format.js'
import { ACTIVE_STATUS, ATTENDANCE_STATUS, CHARGE_STATE, GROUP_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from '../../utils/labels.js'
import { studentDeleteMessage } from '../../utils/messages.js'

/** /admin/students/:id — student profile (TZ §7). */
const TABS = ['groups', 'payments', 'attendance', 'results', 'info']

export default function StudentProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [tab, setTab] = useTabParam(TABS)
  const [modal, setModal] = useState(null)
  const { data: student, loading, error, reload } = useApi((o) => studentsApi.get(id, o), [id])
  useDocumentTitle(student?.fullName ?? 'O‘quvchi')

  const breadcrumbs = [
    { label: 'Boshqaruv', to: '/admin/dashboard' },
    { label: 'O‘quvchilar', to: '/admin/students' },
    { label: student?.fullName ?? '…' },
  ]

  if (error && !student) {
    return (
      <>
        <PageHeader breadcrumbs={breadcrumbs} title="O‘quvchi" />
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      </>
    )
  }
  if (loading || !student) {
    return (
      <>
        <PageHeader breadcrumbs={breadcrumbs} title={<Skeleton width={260} height={30} />} />
        <section className="page-stats">
          {[1, 2, 3, 4].map((i) => (
            <StatCard key={i} loading label="…" />
          ))}
        </section>
      </>
    )
  }

  const close = () => setModal(null)
  const saved = () => {
    setModal(null)
    reload({ silent: true })
  }

  const active = student.enrollments.filter((e) => !e.leftDate)
  const monthly = active.reduce((sum, e) => sum + e.monthlyAmount, 0)
  const inactive = student.status === 'inactive'

  const toggleStatus = async () => {
    const next = inactive ? 'active' : 'inactive'
    if (next === 'inactive') {
      const ok = await confirm({
        title: 'O‘quvchi nofaol qilinsinmi?',
        message: active.length
          ? `${student.fullName} bugungi sana bilan ${active.length} ta guruhdan chiqariladi va keyingi oylar uchun to‘lov hisoblanmaydi. Qarzi saqlanib qoladi.`
          : `${student.fullName} nofaol holatga o‘tadi.`,
        confirmLabel: 'Nofaol qilish',
        tone: 'danger',
      })
      if (!ok) return
    }
    try {
      await studentsApi.setStatus(student.id, next)
      toast.success(next === 'active' ? 'O‘quvchi faollashtirildi.' : 'O‘quvchi nofaol holatga o‘tkazildi.')
      reload({ silent: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const remove = async () => {
    const ok = await confirm({ title: 'O‘quvchi o‘chirilsinmi?', message: studentDeleteMessage(student), confirmLabel: 'O‘chirish', tone: 'danger' })
    if (!ok) return
    try {
      await studentsApi.remove(student.id)
      toast.success('O‘quvchi o‘chirildi.')
      navigate('/admin/students', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const { attendance, finance } = student
  const teachers = [...new Map(active.filter((e) => e.teacherId).map((e) => [e.teacherId, e])).values()]

  return (
    <>
      <PageHeader
        breadcrumbs={breadcrumbs}
        title={student.fullName}
        description={
          <>
            <a className="ui-link" href={`tel:${student.phone}`}>
              <Phone size={14} aria-hidden="true" /> {student.phone}
            </a>{' '}
            · <StatusBadge map={ACTIVE_STATUS} value={student.status} />
          </>
        }
        actions={
          <>
            <Button icon={HandCoins} onClick={() => setModal({ type: 'pay' })}>
              To‘lov qabul qilish
            </Button>
            <Button variant="secondary" icon={UserPlus} onClick={() => setModal({ type: 'enroll' })} disabled={inactive} title={inactive ? 'Nofaol o‘quvchi' : undefined}>
              Guruhga qo‘shish
            </Button>
            <Button variant="secondary" icon={Pencil} onClick={() => setModal({ type: 'edit' })}>
              Tahrirlash
            </Button>
            <Button variant="secondary" icon={Power} onClick={toggleStatus}>
              {inactive ? 'Faollashtirish' : 'Nofaol qilish'}
            </Button>
            <Button variant="ghost" icon={Trash2} onClick={remove} aria-label="O‘chirish" title="O‘chirish" />
          </>
        }
      />

      <section className="page-stats" aria-label="Ko‘rsatkichlar">
        <StatCard
          icon={Wallet}
          tone={finance.balance > 0 ? 'walnut' : 'green'}
          label={finance.balance > 0 ? 'Qarzdorlik' : 'Balans'}
          value={<Balance value={finance.balance} />}
          hint={finance.balance < 0 ? 'oldindan to‘langan' : finance.balance === 0 ? 'qarzi yo‘q' : 'to‘lanishi kerak'}
        />
        <StatCard icon={Banknote} tone="gold" label="Oylik to‘lov" value={<Money value={monthly} />} hint={`${active.length} ta guruh bo‘yicha`} />
        <StatCard
          icon={CalendarCheck}
          label="Davomat"
          value={attendance.rate === null ? '—' : `${attendance.rate}%`}
          hint={attendance.total ? `${attendance.total} ta darsdan ${attendance.present + attendance.late} tasida qatnashgan` : 'hali davomat yozilmagan'}
        />
        <StatCard icon={CalendarDays} tone="walnut" label="Ro‘yxatdan o‘tgan" value={formatDate(student.enrolledDate)} />
      </section>

      <Card>
        <Tabs
          label="O‘quvchi ma’lumotlari"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'groups', label: 'Guruhlar', count: active.length },
            { value: 'payments', label: 'To‘lovlar', count: student.payments.length },
            { value: 'attendance', label: 'Davomat', count: attendance.total },
            { value: 'results', label: 'Natijalar', count: student.results.length },
            { value: 'info', label: 'Ma’lumotlar' },
          ]}
        />

        {tab === 'groups' && (
          <TabPanel value="groups">
            <DataTable
              caption="O‘quvchining guruhlari"
              rows={student.enrollments}
              empty={
                <EmptyState
                  compact
                  icon={UsersRound}
                  title="Guruhga biriktirilmagan"
                  description="Guruhga qo‘shing: kurs, o‘qituvchi va oylik to‘lov shu yerda ko‘rinadi."
                  action={!inactive && <Button size="sm" icon={UserPlus} onClick={() => setModal({ type: 'enroll' })}>Guruhga qo‘shish</Button>}
                />
              }
              columns={[
                {
                  key: 'groupName',
                  header: 'Guruh',
                  primary: true,
                  render: (e) => (
                    <>
                      <Link className="ui-link" to={`/admin/groups/${e.groupId}`}>{e.groupName}</Link>
                      <span className="ui-sub">{e.courseName}</span>
                    </>
                  ),
                },
                { key: 'teacher', header: 'O‘qituvchi', render: (e) => (e.teacherId ? <Link className="ui-link" to={`/admin/teachers/${e.teacherId}`}>{e.teacherName}</Link> : '—') },
                { key: 'schedule', header: 'Dars vaqti', render: (e) => <span className="nowrap">{formatSchedule(e.lessonDays, e.startTime, e.endTime)}</span> },
                {
                  key: 'period',
                  header: 'Muddat',
                  render: (e) => (
                    <span className="nowrap">
                      {formatDate(e.joinedDate)} — {e.leftDate ? formatDate(e.leftDate) : 'hozirgacha'}
                    </span>
                  ),
                },
                {
                  key: 'monthlyAmount',
                  header: 'Oylik to‘lov',
                  align: 'right',
                  render: (e) => (
                    <>
                      <span className="ui-amount">{formatMoney(e.monthlyAmount)}</span>
                      {e.discountType !== 'none' && <span className="ui-sub">chegirma {formatDiscount(e.discountType, e.discountValue)}</span>}
                    </>
                  ),
                },
                { key: 'status', header: 'Holat', render: (e) => (e.leftDate ? <StatusBadge map={GROUP_STATUS} value="finished" /> : <StatusBadge map={GROUP_STATUS} value={e.groupStatus} />) },
                {
                  key: 'actions',
                  header: 'Amallar',
                  align: 'right',
                  render: (e) =>
                    !e.leftDate && (
                      <span className="ui-row-actions">
                        <Button variant="ghost" size="sm" icon={SlidersHorizontal} aria-label={`${e.groupName}: to‘lov shartlari`} title="To‘lov shartlari" onClick={() => setModal({ type: 'terms', enrollment: e })} />
                        <Button variant="ghost" size="sm" icon={LogOut} aria-label={`${e.groupName}: guruhdan chiqarish`} title="Guruhdan chiqarish" onClick={() => setModal({ type: 'leave', enrollment: e })} />
                      </span>
                    ),
                },
              ]}
            />
          </TabPanel>
        )}

        {tab === 'payments' && (
          <TabPanel value="payments">
            <div className="finance-summary">
              <div><span>Hisoblangan</span><strong>{formatMoney(finance.charged)}</strong></div>
              <div><span>To‘langan</span><strong>{formatMoney(finance.paid)}</strong></div>
              <div><span>{finance.balance > 0 ? 'Qarzdorlik' : 'Balans'}</span><strong><Balance value={finance.balance} /></strong></div>
            </div>
            <h3 className="section-title">Oylik to‘lov jadvali</h3>
            <DataTable
              caption="Oylik to‘lov jadvali"
              rows={student.schedule}
              empty={<EmptyState compact icon={Banknote} title="Hali hisoblangan oy yo‘q" description="O‘quvchi guruhga qo‘shilgach, har oy uchun to‘lov avtomatik hisoblanadi." />}
              columns={[
                { key: 'period', header: 'Oy', primary: true, render: (c) => formatPeriod(c.period) },
                { key: 'course', header: 'Kurs / guruh', render: (c) => (<>{c.courseName}{c.groupName && <span className="ui-sub">{c.groupName}</span>}</>) },
                {
                  key: 'amount',
                  header: 'Summa',
                  align: 'right',
                  render: (c) => (
                    <>
                      <span className="ui-amount">{formatMoney(c.amount)}</span>
                      {c.discountAmount > 0 && <span className="ui-sub">chegirma {formatMoney(c.discountAmount)}</span>}
                    </>
                  ),
                },
                { key: 'paid', header: 'To‘langan', align: 'right', render: (c) => <span className="ui-amount">{formatMoney(c.paid)}</span> },
                { key: 'remaining', header: 'Qoldiq', align: 'right', render: (c) => <span className={`ui-amount${c.remaining ? ' ui-amount--debt' : ''}`}>{formatMoney(c.remaining)}</span> },
                { key: 'state', header: 'Holat', render: (c) => <StatusBadge map={CHARGE_STATE} value={c.state} /> },
              ]}
            />
            <h3 className="section-title">To‘lovlar tarixi</h3>
            <DataTable
              caption="To‘lovlar tarixi"
              rows={student.payments}
              empty={<EmptyState compact icon={Wallet} title="Hali to‘lov qabul qilinmagan" description="Qabul qilingan to‘lovlar shu yerda ko‘rinadi." action={<Button size="sm" icon={HandCoins} onClick={() => setModal({ type: 'pay' })}>To‘lov qabul qilish</Button>} />}
              columns={[
                { key: 'paidDate', header: 'Sana', primary: true, render: (p) => formatDate(p.paidDate) },
                { key: 'amount', header: 'Summa', align: 'right', render: (p) => <span className={`ui-amount${p.status === 'cancelled' ? ' is-struck' : ''}`}>{formatMoney(p.amount)}</span> },
                { key: 'method', header: 'Usul', render: (p) => PAYMENT_METHOD[p.method] },
                { key: 'note', header: 'Izoh', render: (p) => p.note || (p.cancelReason ? `Bekor qilindi: ${p.cancelReason}` : '—') },
                { key: 'status', header: 'Holat', render: (p) => <StatusBadge map={PAYMENT_STATUS} value={p.status} /> },
                {
                  key: 'actions',
                  header: 'Amallar',
                  align: 'right',
                  render: (p) =>
                    p.status === 'completed' && (
                      <span className="ui-row-actions">
                        <Button variant="ghost" size="sm" icon={Ban} aria-label={`${formatMoney(p.amount)}, ${formatDate(p.paidDate)}: bekor qilish`} title="Bekor qilish" onClick={() => setModal({ type: 'cancel', payment: p })} />
                      </span>
                    ),
                },
              ]}
            />
          </TabPanel>
        )}

        {tab === 'attendance' && (
          <TabPanel value="attendance">
            <div className="finance-summary">
              <div><span>Keldi</span><strong>{attendance.present}</strong></div>
              <div><span>Kechikdi</span><strong>{attendance.late}</strong></div>
              <div><span>Kelmadi</span><strong>{attendance.absent}</strong></div>
              <div><span>Qatnashish</span><strong>{attendance.rate === null ? '—' : `${attendance.rate}%`}</strong></div>
            </div>
            <DataTable
              caption="Davomat tarixi (oxirgi 60 ta dars)"
              rows={attendance.recent}
              empty={<EmptyState compact icon={CalendarCheck} title="Hali davomat yozilmagan" description="Davomat “Davomat” bo‘limida guruh va sana bo‘yicha belgilanadi." />}
              columns={[
                { key: 'lessonDate', header: 'Sana', primary: true, render: (a) => formatDate(a.lessonDate) },
                { key: 'groupName', header: 'Guruh' },
                { key: 'status', header: 'Holat', render: (a) => <StatusBadge map={ATTENDANCE_STATUS} value={a.status} /> },
                { key: 'note', header: 'Izoh', render: (a) => a.note || '—' },
              ]}
            />
          </TabPanel>
        )}

        {tab === 'results' && (
          <TabPanel value="results">
            <div className="tab-actions">
              <Button size="sm" icon={Award} onClick={() => setModal({ type: 'result' })}>Natija qo‘shish</Button>
            </div>
            <DataTable
              caption="Imtihon natijalari"
              rows={student.results}
              onRowClick={(r) => setModal({ type: 'result', result: r })}
              empty={<EmptyState compact icon={Award} title="Hali natija kiritilmagan" description="Listening, Reading, Writing, Speaking va CEFR darajasini kiriting." />}
              columns={[
                { key: 'examDate', header: 'Sana', primary: true, render: (r) => (<>{formatDate(r.examDate)}<span className="ui-sub">{resultTitle(r)}</span></>) },
                { key: 'listening', header: 'Listening', align: 'center', render: (r) => formatScore(r.listening) },
                { key: 'reading', header: 'Reading', align: 'center', render: (r) => formatScore(r.reading) },
                { key: 'writing', header: 'Writing', align: 'center', render: (r) => formatScore(r.writing) },
                { key: 'speaking', header: 'Speaking', align: 'center', render: (r) => formatScore(r.speaking) },
                { key: 'overall', header: 'Umumiy', align: 'center', render: (r) => <strong>{formatScore(r.overall)}</strong> },
                { key: 'mark', header: 'Daraja', align: 'center', render: (r) => (resultMark(r) ? <span className="cefr-badge">{resultMark(r)}</span> : '—') },
              ]}
            />
          </TabPanel>
        )}

        {tab === 'info' && (
          <TabPanel value="info">
            <InfoList
              items={[
                { label: 'Telefon', value: student.phone },
                { label: 'Tug‘ilgan sana', value: student.birthDate && formatDate(student.birthDate) },
                { label: 'Ota-onasi', value: student.parentName },
                { label: 'Ota-onasining telefoni', value: student.parentPhone },
                { label: 'Ro‘yxatdan o‘tgan', value: formatDate(student.enrolledDate) },
                { label: 'O‘qituvchilari', value: teachers.map((e) => e.teacherName).join(', ') },
                { label: 'Izoh', value: student.notes, wide: true },
              ]}
            />
          </TabPanel>
        )}
      </Card>

      {modal?.type === 'edit' && <StudentFormModal student={student} onClose={close} onSaved={saved} />}
      {modal?.type === 'pay' && (
        <PaymentFormModal
          student={{ id: student.id, fullName: student.fullName, phone: student.phone, balance: finance.balance }}
          onClose={close}
          onSaved={() => {
            saved()
            setTab('payments')
          }}
        />
      )}
      {modal?.type === 'result' && (
        <ResultFormModal
          result={modal.result && { ...modal.result, studentId: student.id }}
          student={{ id: student.id, fullName: student.fullName, phone: student.phone }}
          onClose={close}
          onSaved={saved}
          onChanged={() => reload({ silent: true })}
        />
      )}
      {modal?.type === 'cancel' && <CancelPaymentModal payment={modal.payment} studentName={student.fullName} onClose={close} onSaved={saved} />}
      {modal?.type === 'enroll' && (
        <EnrollModal student={student} excludeGroupIds={active.map((e) => e.groupId)} onClose={close} onSaved={saved} />
      )}
      {modal?.type === 'terms' && (
        <EnrollmentTermsModal enrollment={modal.enrollment} title={`${student.fullName} · ${modal.enrollment.groupName}`} onClose={close} onSaved={saved} />
      )}
      {modal?.type === 'leave' && (
        <LeaveGroupModal enrollment={modal.enrollment} studentName={student.fullName} groupName={modal.enrollment.groupName} onClose={close} onSaved={saved} />
      )}
    </>
  )
}
