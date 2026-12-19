import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CalendarDays, Pencil, Phone, Trash2, UserRound, UsersRound } from 'lucide-react'
import { teachersApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import {
  Badge, Button, Card, DataTable, EmptyState, ErrorState, ImageField, InfoList, PageHeader, Skeleton, StatCard, StatusBadge,
} from '../../components/ui/index.js'
import TeacherFormModal from '../../components/admin/forms/TeacherFormModal.jsx'
import { formatDate, formatNumber, formatSchedule } from '../../utils/format.js'
import { ACTIVE_STATUS, GROUP_STATUS } from '../../utils/labels.js'
import { teacherDeleteMessage } from '../../utils/messages.js'

/** /admin/teachers/:id — teacher profile (TZ §8). */
export default function TeacherProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [editing, setEditing] = useState(false)
  const { data: teacher, loading, error, reload, setData } = useApi((o) => teachersApi.get(id, o), [id])
  useDocumentTitle(teacher?.fullName ?? 'O‘qituvchi')

  const breadcrumbs = [
    { label: 'Boshqaruv', to: '/admin/dashboard' },
    { label: 'O‘qituvchilar', to: '/admin/teachers' },
    { label: teacher?.fullName ?? '…' },
  ]

  if (error && !teacher) {
    return (
      <>
        <PageHeader breadcrumbs={breadcrumbs} title="O‘qituvchi" />
        <Card>
          <ErrorState message={error} onRetry={reload} />
        </Card>
      </>
    )
  }

  if (loading || !teacher) {
    return (
      <>
        <PageHeader breadcrumbs={breadcrumbs} title={<Skeleton width={260} height={30} />} />
        <Card>
          <div className="dash-skeleton">
            <Skeleton width="40%" />
            <Skeleton width="70%" />
          </div>
        </Card>
      </>
    )
  }

  const remove = async () => {
    const ok = await confirm({ title: 'O‘qituvchi o‘chirilsinmi?', message: teacherDeleteMessage(teacher), confirmLabel: 'O‘chirish', tone: 'danger' })
    if (!ok) return
    try {
      await teachersApi.remove(teacher.id)
      toast.success('O‘qituvchi o‘chirildi.')
      navigate('/admin/teachers', { replace: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const activeGroups = teacher.groups.filter((g) => g.status !== 'finished')

  return (
    <>
      <PageHeader
        breadcrumbs={breadcrumbs}
        title={teacher.fullName}
        description={teacher.specialization || 'Mutaxassislik ko‘rsatilmagan'}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
              Tahrirlash
            </Button>
            <Button variant="ghost" icon={Trash2} onClick={remove}>
              O‘chirish
            </Button>
          </>
        }
      />

      <section className="page-stats" aria-label="Ko‘rsatkichlar">
        <StatCard icon={UsersRound} label="Faol guruhlar" value={formatNumber(teacher.groupCount)} />
        <StatCard icon={UsersRound} tone="gold" label="O‘quvchilar" value={formatNumber(teacher.studentCount)} hint="faol guruhlardagi" />
        <StatCard icon={CalendarDays} tone="walnut" label="Ishga qabul qilingan" value={teacher.hiredDate ? formatDate(teacher.hiredDate) : '—'} />
      </section>

      <div className="page-grid">
        <Card title="Biriktirilgan guruhlar" padded={false} className="page-grid__main">
          <DataTable
            caption="O‘qituvchining guruhlari"
            rows={teacher.groups}
            onRowClick={(g) => navigate(`/admin/groups/${g.id}`)}
            empty={<EmptyState compact icon={UsersRound} title="Guruh tayinlanmagan" description="Guruh sahifasida o‘qituvchini tayinlash mumkin." />}
            columns={[
              { key: 'name', header: 'Guruh', primary: true, render: (g) => (<>{g.name}<span className="ui-sub">{g.courseName}</span></>) },
              { key: 'schedule', header: 'Dars vaqti', render: (g) => <span className="nowrap">{formatSchedule(g.lessonDays, g.startTime, g.endTime)}</span> },
              { key: 'room', header: 'Xona', render: (g) => g.room || '—' },
              { key: 'studentCount', header: 'O‘quvchilar', align: 'center' },
              { key: 'status', header: 'Holat', render: (g) => <StatusBadge map={GROUP_STATUS} value={g.status} /> },
            ]}
          />
        </Card>
        <Card title="Ma’lumotlar">
          <ImageField
            label="Rasm"
            hint={teacher.isPublic ? 'Saytdagi “O‘qituvchilar” bo‘limida ko‘rinadi.' : 'Saytda ko‘rsatish yoqilsa, saytda chiqadi.'}
            shape="round"
            square
            maxSize={600}
            placeholder={UserRound}
            value={teacher.photoUrl}
            onUpload={async (image) => {
              setData(await teachersApi.uploadPhoto(teacher.id, image))
              toast.success('Rasm yuklandi.')
            }}
            onRemove={async () => {
              setData(await teachersApi.removePhoto(teacher.id))
              toast.success('Rasm o‘chirildi.')
            }}
          />
          <InfoList
            columns={1}
            items={[
              { label: 'Holati', value: <StatusBadge map={ACTIVE_STATUS} value={teacher.status} /> },
              {
                label: 'Telefon',
                value: teacher.phone && (
                  <a className="ui-link" href={`tel:${teacher.phone}`}>
                    <Phone size={14} aria-hidden="true" /> {teacher.phone}
                  </a>
                ),
              },
              { label: 'Mutaxassisligi', value: teacher.specialization },
              { label: 'Tajribasi', value: teacher.experience },
              { label: 'Saytda', value: teacher.isPublic ? <Badge tone="gold">Ko‘rinadi</Badge> : 'Ko‘rinmaydi' },
              { label: 'Dars kunlari', value: activeGroups.length ? `haftada ${new Set(activeGroups.flatMap((g) => g.lessonDays)).size} kun` : '' },
              { label: 'Qisqacha ma’lumot', value: teacher.bio },
            ]}
          />
        </Card>
      </div>

      {editing && (
        <TeacherFormModal
          teacher={teacher}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            reload({ silent: true })
          }}
        />
      )}
    </>
  )
}
