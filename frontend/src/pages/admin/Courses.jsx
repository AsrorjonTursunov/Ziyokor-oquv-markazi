import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookOpen, Pencil, Plus, Trash2, UsersRound } from 'lucide-react'
import { coursesApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import {
  Badge, Button, Card, DataTable, EmptyState, ErrorState, InfoList, Modal, PageHeader,
  Pagination, SearchInput, Select, Skeleton, StatusBadge, Toolbar,
} from '../../components/ui/index.js'
import CourseFormModal from '../../components/admin/forms/CourseFormModal.jsx'
import GroupFormModal from '../../components/admin/forms/GroupFormModal.jsx'
import { formatMoney, formatNumber, formatSchedule } from '../../utils/format.js'
import { ACTIVE_STATUS, GROUP_STATUS } from '../../utils/labels.js'

const DEFAULTS = { page: 1, q: '', status: '' }
const PAGE_SIZE = 20
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Kurslar' }]

/** /admin/courses (TZ §9). ?id=5 opens the course card (used by global search). */
export default function Courses() {
  useDocumentTitle('Kurslar')
  const toast = useToast()
  const confirm = useConfirm()
  const [params, setParams] = useListParams(DEFAULTS)
  const [search, setSearch] = useSearchParams()
  const [editing, setEditing] = useState(null) // null | 'new' | course
  const { data, loading, error, reload } = useApi((o) => coursesApi.list({ ...params, pageSize: PAGE_SIZE }, o), [params])

  const openId = Number(search.get('id')) || null
  const setOpenId = (id) =>
    setSearch((prev) => {
      const next = new URLSearchParams(prev)
      if (id) next.set('id', id)
      else next.delete('id')
      return next
    })

  const remove = async (course) => {
    const ok = await confirm({
      title: 'Kurs o‘chirilsinmi?',
      message: `“${course.name}” kursi butunlay o‘chiriladi. Guruhlari yoki to‘lov tarixi bo‘lsa, o‘chirib bo‘lmaydi — uni “Nofaol” qiling.`,
      confirmLabel: 'O‘chirish',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await coursesApi.remove(course.id)
      toast.success('Kurs o‘chirildi.')
      setOpenId(null)
      reload({ silent: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const filtered = Boolean(params.q || params.status)
  const rows = data?.items ?? []

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="Kurslar"
        description="Kurslar, ularning oylik narxi, davomiyligi va guruhlari."
        actions={
          <Button icon={Plus} onClick={() => setEditing('new')}>
            Kurs qo‘shish
          </Button>
        }
      />

      <Card padded={false}>
        <Toolbar>
          <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Kurs nomi bo‘yicha qidirish" label="Kurslarni qidirish" />
          <Select value={params.status} onChange={(e) => setParams({ status: e.target.value })} aria-label="Holat bo‘yicha filtr">
            <option value="">Barcha holatlar</option>
            <option value="active">Faol</option>
            <option value="inactive">Nofaol</option>
          </Select>
        </Toolbar>

        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (
          <>
            <DataTable
              caption="Kurslar ro‘yxati"
              loading={loading}
              rows={rows}
              onRowClick={(row) => setOpenId(row.id)}
              empty={
                filtered ? (
                  <EmptyState icon={BookOpen} title="Hech narsa topilmadi" description="Qidiruv yoki filtrni o‘zgartirib ko‘ring." />
                ) : (
                  <EmptyState
                    icon={BookOpen}
                    title="Hali kurs qo‘shilmagan"
                    description="Markazdagi kurslarni, ularning oylik narxi bilan qo‘shing. Guruhlar kurslarga biriktiriladi."
                    action={<Button icon={Plus} onClick={() => setEditing('new')}>Kurs qo‘shish</Button>}
                  />
                )
              }
              columns={[
                {
                  key: 'name',
                  header: 'Kurs',
                  primary: true,
                  render: (c) => (
                    <>
                      {c.name}
                      {c.description && <span className="ui-sub">{c.description.length > 80 ? `${c.description.slice(0, 80)}…` : c.description}</span>}
                    </>
                  ),
                },
                { key: 'monthlyPrice', header: 'Oylik narxi', align: 'right', render: (c) => <span className="ui-amount">{formatMoney(c.monthlyPrice)}</span> },
                { key: 'durationMonths', header: 'Davomiyligi', render: (c) => (c.durationMonths ? `${c.durationMonths} oy` : '—') },
                { key: 'groupCount', header: 'Guruhlar', align: 'center', render: (c) => formatNumber(c.groupCount) },
                { key: 'studentCount', header: 'O‘quvchilar', align: 'center', render: (c) => formatNumber(c.studentCount) },
                { key: 'status', header: 'Holat', render: (c) => <StatusBadge map={ACTIVE_STATUS} value={c.status} /> },
                { key: 'isPublic', header: 'Saytda', render: (c) => (c.isPublic ? <Badge tone="gold">Ko‘rinadi</Badge> : <span className="ui-muted">Yo‘q</span>) },
                {
                  key: 'actions',
                  header: 'Amallar',
                  align: 'right',
                  render: (c) => (
                    <span className="ui-row-actions" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="sm" icon={Pencil} aria-label={`${c.name}: tahrirlash`} onClick={() => setEditing(c)} />
                      <Button variant="ghost" size="sm" icon={Trash2} aria-label={`${c.name}: o‘chirish`} onClick={() => remove(c)} />
                    </span>
                  ),
                },
              ]}
            />
            <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onChange={(page) => setParams({ page })} />
          </>
        )}
      </Card>

      {editing && (
        <CourseFormModal
          course={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload({ silent: true })
          }}
        />
      )}
      {openId && !editing && <CourseCard id={openId} onClose={() => setOpenId(null)} onEdit={setEditing} onDelete={remove} />}
    </>
  )
}

/** Course details with its groups (TZ §9 "Kursga tegishli guruhlar"). */
function CourseCard({ id, onClose, onEdit, onDelete }) {
  const { data: course, loading, error, reload } = useApi((o) => coursesApi.get(id, o), [id])
  const [creatingGroup, setCreatingGroup] = useState(false)

  if (creatingGroup) {
    return (
      <GroupFormModal
        defaults={{ courseId: String(id) }}
        onClose={() => setCreatingGroup(false)}
        onSaved={() => {
          setCreatingGroup(false)
          reload({ silent: true })
        }}
      />
    )
  }

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={course?.name ?? 'Kurs'}
      description={course ? `${formatMoney(course.monthlyPrice)} / oy${course.durationMonths ? ` · ${course.durationMonths} oy` : ''}` : undefined}
      footer={
        course && (
          <>
            <Button variant="ghost" icon={Trash2} onClick={() => onDelete(course)} className="ui-modal__extra">
              O‘chirish
            </Button>
            <Button variant="secondary" icon={Pencil} onClick={() => onEdit(course)}>
              Tahrirlash
            </Button>
            <Button icon={Plus} onClick={() => setCreatingGroup(true)}>
              Guruh ochish
            </Button>
          </>
        )
      }
    >
      {error ? (
        <ErrorState compact message={error} onRetry={reload} />
      ) : loading ? (
        <div className="dash-skeleton">
          <Skeleton width="60%" />
          <Skeleton width="80%" />
          <Skeleton width="40%" />
        </div>
      ) : (
        <div className="ui-form">
          <InfoList
            items={[
              { label: 'Holati', value: <StatusBadge map={ACTIVE_STATUS} value={course.status} /> },
              { label: 'Saytda', value: course.isPublic ? 'Ko‘rinadi' : 'Ko‘rinmaydi' },
              { label: 'Faol guruhlar', value: formatNumber(course.groupCount) },
              { label: 'O‘quvchilar', value: formatNumber(course.studentCount) },
              { label: 'Tavsifi', value: course.description, wide: true },
            ]}
          />
          <section className="ui-form-section">
            <h3 className="ui-form-section__title">Kursga tegishli guruhlar</h3>
            {course.groups.length === 0 ? (
              <EmptyState compact icon={UsersRound} title="Bu kursda hali guruh yo‘q" />
            ) : (
              <ul className="list-rows">
                {course.groups.map((g) => (
                  <li key={g.id}>
                    <Link to={`/admin/groups/${g.id}`} className="ui-link">
                      {g.name}
                    </Link>
                    <span className="ui-muted">
                      {formatSchedule(g.lessonDays, g.startTime, g.endTime)} · {g.teacherName ?? 'o‘qituvchi tayinlanmagan'}
                    </span>
                    <span className="list-rows__end">
                      {g.studentCount}
                      {g.capacity ? `/${g.capacity}` : ''} nafar <StatusBadge map={GROUP_STATUS} value={g.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  )
}
