import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Banknote, CalendarCheck, CalendarClock, LogOut, Pencil, SlidersHorizontal, Trash2, UserPlus, UsersRound } from 'lucide-react'
import { groupsApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import {
  Balance, Button, Card, DataTable, EmptyState, ErrorState, InfoList, Money, PageHeader, Skeleton, StatCard, StatusBadge,
} from '../../components/ui/index.js'
import GroupFormModal from '../../components/admin/forms/GroupFormModal.jsx'
import { EnrollModal, EnrollmentTermsModal, LeaveGroupModal } from '../../components/admin/forms/EnrollmentModals.jsx'
import { formatDate, formatDiscount, formatMoney, formatNumber, formatSchedule } from '../../utils/format.js'
import { GROUP_STATUS } from '../../utils/labels.js'
import { groupDeleteMessage } from '../../utils/messages.js'

/** /admin/groups/:id — group page: schedule, teacher, members (TZ §10). */
export default function GroupDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [modal, setModal] = useState(null) // { type: 'edit' | 'enroll' | 'terms' | 'leave', member? }
  const [showFormer, setShowFormer] = useState(false)
  const { data: group, loading, error, reload } = useApi((o) => groupsApi.get(id, o), [id])
  useDocumentTitle(group?.name ?? 'Guruh')

  const breadcrumbs = [
    { label: 'Boshqaruv', to: '/admin/dashboard' },
    { label: 'Guruhlar', to: '/admin/groups' },
    { label: group?.name ?? '…' },
  ]

  if (error && !group) {
    return (
      <>
        <PageHeader breadcrumbs={breadcrumbs} title="Guruh" />
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      </>
    )
  }
  if (loading || !group) {
    return (
      <>
        <PageHeader breadcrumbs={breadcrumbs} title={<Skeleton width={220} height={30} />} />
        <Card>
          <div className="dash-skeleton">
            <Skeleton width="50%" />
            <Skeleton width="70%" />
          </div>
        </Card>
      </>
    )
  }

  const close = () => setModal(null)
  const saved = () => {
    setModal(null)
    reload({ silent: true })
  }

  const remove = async () => {
    const ok = await confirm({ title: 'Guruh o‘chirilsinmi?', message: groupDeleteMessage(group), confirmLabel: 'O‘chirish', tone: 'danger' })
    if (!ok) return
    try {
      await groupsApi.remove(group.id)
      toast.success('Guruh o‘chirildi.')
      navigate('/admin/groups', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const full = Boolean(group.capacity && group.members.length >= group.capacity)
  const finished = group.status === 'finished'
  const monthlyTotal = group.members.reduce((sum, m) => sum + m.monthlyAmount, 0)
  const debt = group.members.reduce((sum, m) => sum + Math.max(0, m.balance), 0)

  return (
    <>
      <PageHeader
        breadcrumbs={breadcrumbs}
        title={group.name}
        description={
          <>
            <Link className="ui-link" to={`/admin/courses?id=${group.courseId}`}>{group.courseName}</Link> · <StatusBadge map={GROUP_STATUS} value={group.status} />
          </>
        }
        actions={
          <>
            <Button
              icon={UserPlus}
              onClick={() => setModal({ type: 'enroll' })}
              disabled={finished || full}
              title={finished ? 'Tugagan guruh' : full ? 'Guruh to‘lgan' : undefined}
            >
              O‘quvchi qo‘shish
            </Button>
            <Button as={Link} variant="secondary" icon={CalendarCheck} to={`/admin/attendance?groupId=${group.id}`}>
              Davomat
            </Button>
            <Button variant="secondary" icon={Pencil} onClick={() => setModal({ type: 'edit' })}>
              Tahrirlash
            </Button>
            <Button variant="ghost" icon={Trash2} onClick={remove}>
              O‘chirish
            </Button>
          </>
        }
      />

      <section className="page-stats" aria-label="Ko‘rsatkichlar">
        <StatCard icon={UsersRound} label="O‘quvchilar" value={`${group.members.length}${group.capacity ? ` / ${group.capacity}` : ''}`} hint={full ? 'guruh to‘lgan' : group.capacity ? `${group.capacity - group.members.length} ta bo‘sh o‘rin` : 'sig‘im cheklanmagan'} />
        <StatCard icon={CalendarClock} label="Dars vaqti" value={`${group.startTime}–${group.endTime}`} hint={formatSchedule(group.lessonDays)} />
        <StatCard icon={Banknote} tone="gold" label="Oylik tushum (reja)" value={<Money value={monthlyTotal} />} hint="chegirmalar hisobga olingan" />
        <StatCard icon={Banknote} tone="walnut" label="Qarzdorlik" value={<Money value={debt} />} hint="guruh o‘quvchilarining umumiy qarzi" />
      </section>

      <div className="page-grid">
        <div className="page-grid__main">
          <Card
            title="Guruhdagi o‘quvchilar"
            padded={false}
            actions={
              !finished && (
                <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => setModal({ type: 'enroll' })} disabled={full}>
                  Qo‘shish
                </Button>
              )
            }
          >
            <DataTable
              caption="Guruhdagi o‘quvchilar"
              rows={group.members}
              rowKey="enrollmentId"
              onRowClick={(m) => navigate(`/admin/students/${m.studentId}`)}
              empty={
                <EmptyState
                  compact
                  icon={UsersRound}
                  title={finished ? 'Guruh tugagan' : 'Guruhda hali o‘quvchi yo‘q'}
                  description={finished ? 'Avvalgi o‘quvchilar quyidagi ro‘yxatda.' : 'O‘quvchi qo‘shing: oylik to‘lov va chegirma shu yerda belgilanadi.'}
                />
              }
              columns={[
                { key: 'fullName', header: 'O‘quvchi', primary: true, render: (m) => (<>{m.fullName}<span className="ui-sub">{m.phone}</span></>) },
                { key: 'joinedDate', header: 'Qo‘shilgan', render: (m) => <span className="nowrap">{formatDate(m.joinedDate)}</span> },
                {
                  key: 'monthlyAmount',
                  header: 'Oylik to‘lov',
                  align: 'right',
                  render: (m) => (
                    <>
                      <span className="ui-amount">{formatMoney(m.monthlyAmount)}</span>
                      {m.discountType !== 'none' && <span className="ui-sub">chegirma {formatDiscount(m.discountType, m.discountValue)}</span>}
                    </>
                  ),
                },
                { key: 'balance', header: 'Balans', align: 'right', render: (m) => <Balance value={m.balance} /> },
                {
                  key: 'actions',
                  header: 'Amallar',
                  align: 'right',
                  render: (m) => (
                    <span className="ui-row-actions" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="sm" icon={SlidersHorizontal} aria-label={`${m.fullName}: to‘lov shartlari`} title="To‘lov shartlari" onClick={() => setModal({ type: 'terms', member: m })} />
                      <Button variant="ghost" size="sm" icon={LogOut} aria-label={`${m.fullName}: guruhdan chiqarish`} title="Guruhdan chiqarish" onClick={() => setModal({ type: 'leave', member: m })} />
                    </span>
                  ),
                },
              ]}
            />
          </Card>

          {group.formerMembers.length > 0 && (
            <Card
              title="Avvalgi o‘quvchilar"
              description={`${group.formerMembers.length} nafar`}
              padded={false}
              actions={
                <Button size="sm" variant="ghost" onClick={() => setShowFormer((v) => !v)} aria-expanded={showFormer}>
                  {showFormer ? 'Yashirish' : 'Ko‘rsatish'}
                </Button>
              }
            >
              {showFormer && (
                <DataTable
                  caption="Guruhdan chiqqan o‘quvchilar"
                  rows={group.formerMembers}
                  rowKey="enrollmentId"
                  onRowClick={(m) => navigate(`/admin/students/${m.studentId}`)}
                  columns={[
                    { key: 'fullName', header: 'O‘quvchi', primary: true },
                    { key: 'joinedDate', header: 'Qo‘shilgan', render: (m) => formatDate(m.joinedDate) },
                    { key: 'leftDate', header: 'Chiqqan', render: (m) => formatDate(m.leftDate) },
                    { key: 'balance', header: 'Balans', align: 'right', render: (m) => <Balance value={m.balance} /> },
                  ]}
                />
              )}
            </Card>
          )}
        </div>

        <Card title="Guruh ma’lumotlari">
          <InfoList
            columns={1}
            items={[
              { label: 'Kurs', value: `${group.courseName} · ${formatMoney(group.coursePrice)} / oy` },
              { label: 'O‘qituvchi', value: group.teacherId ? <Link className="ui-link" to={`/admin/teachers/${group.teacherId}`}>{group.teacherName}</Link> : 'Tayinlanmagan' },
              { label: 'Dars kunlari', value: formatSchedule(group.lessonDays, group.startTime, group.endTime) },
              { label: 'Xona', value: group.room },
              { label: 'Sig‘imi', value: group.capacity ? `${formatNumber(group.capacity)} nafar` : 'Cheklanmagan' },
              { label: 'Boshlanish sanasi', value: group.startDate && formatDate(group.startDate) },
            ]}
          />
        </Card>
      </div>

      {modal?.type === 'edit' && <GroupFormModal group={group} onClose={close} onSaved={saved} />}
      {modal?.type === 'enroll' && <EnrollModal group={group} onClose={close} onSaved={saved} />}
      {modal?.type === 'terms' && (
        <EnrollmentTermsModal
          enrollment={{ ...modal.member, id: modal.member.enrollmentId }}
          title={`${modal.member.fullName} · ${group.name}`}
          onClose={close}
          onSaved={saved}
        />
      )}
      {modal?.type === 'leave' && (
        <LeaveGroupModal
          enrollment={{ ...modal.member, id: modal.member.enrollmentId }}
          studentName={modal.member.fullName}
          groupName={group.name}
          onClose={close}
          onSaved={saved}
        />
      )}
    </>
  )
}
