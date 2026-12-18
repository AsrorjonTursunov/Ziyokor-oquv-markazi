import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, UsersRound } from 'lucide-react'
import { coursesApi, groupsApi, teachersApi } from '../../services/adminApi.js'
import { useApi } from '../../hooks/useApi.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import {
  Button, Card, DataTable, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, StatusBadge, Toolbar,
} from '../../components/ui/index.js'
import GroupFormModal from '../../components/admin/forms/GroupFormModal.jsx'
import { formatSchedule } from '../../utils/format.js'
import { GROUP_STATUS } from '../../utils/labels.js'

const DEFAULTS = { page: 1, q: '', status: '', courseId: '', teacherId: '' }
const PAGE_SIZE = 20
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Guruhlar' }]

/** /admin/groups (TZ §10). */
export default function Groups() {
  useDocumentTitle('Guruhlar')
  const navigate = useNavigate()
  const [params, setParams] = useListParams(DEFAULTS)
  const [creating, setCreating] = useState(false)
  const { data, loading, error, reload } = useApi((o) => groupsApi.list({ ...params, pageSize: PAGE_SIZE }, o), [params])
  const courses = useApi((o) => coursesApi.options({}, o))
  const teachers = useApi((o) => teachersApi.options({}, o))

  const filtered = Boolean(params.q || params.status || params.courseId || params.teacherId)

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="Guruhlar"
        description="Guruhlar, dars jadvali, o‘qituvchilar va o‘quvchilar soni."
        actions={
          <Button icon={Plus} onClick={() => setCreating(true)}>
            Guruh yaratish
          </Button>
        }
      />
      <Card padded={false}>
        <Toolbar>
          <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Guruh, kurs yoki o‘qituvchi" label="Guruhlarni qidirish" />
          <Select value={params.status} onChange={(e) => setParams({ status: e.target.value })} aria-label="Holat bo‘yicha filtr">
            <option value="">Barcha holatlar</option>
            <option value="active">Faol</option>
            <option value="paused">To‘xtatilgan</option>
            <option value="finished">Tugagan</option>
          </Select>
          <Select value={params.courseId} onChange={(e) => setParams({ courseId: e.target.value })} aria-label="Kurs bo‘yicha filtr">
            <option value="">Barcha kurslar</option>
            {(courses.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Select value={params.teacherId} onChange={(e) => setParams({ teacherId: e.target.value })} aria-label="O‘qituvchi bo‘yicha filtr">
            <option value="">Barcha o‘qituvchilar</option>
            {(teachers.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>{t.fullName}</option>
            ))}
          </Select>
        </Toolbar>
        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (
          <>
            <DataTable
              caption="Guruhlar ro‘yxati"
              loading={loading}
              rows={data?.items ?? []}
              onRowClick={(g) => navigate(`/admin/groups/${g.id}`)}
              empty={
                filtered ? (
                  <EmptyState icon={UsersRound} title="Hech narsa topilmadi" description="Qidiruv yoki filtrlarni o‘zgartirib ko‘ring." />
                ) : (
                  <EmptyState
                    icon={UsersRound}
                    title="Hali guruh yaratilmagan"
                    description="Guruh kursga biriktiriladi: avval kurs qo‘shing, so‘ng guruh yarating va o‘quvchilarni qo‘shing."
                    action={<Button icon={Plus} onClick={() => setCreating(true)}>Guruh yaratish</Button>}
                  />
                )
              }
              columns={[
                { key: 'name', header: 'Guruh', primary: true, render: (g) => (<>{g.name}<span className="ui-sub">{g.courseName}</span></>) },
                { key: 'teacherName', header: 'O‘qituvchi', render: (g) => g.teacherName ?? <span className="ui-muted">Tayinlanmagan</span> },
                { key: 'schedule', header: 'Dars kunlari va vaqti', render: (g) => <span className="nowrap">{formatSchedule(g.lessonDays, g.startTime, g.endTime)}</span> },
                { key: 'room', header: 'Xona', render: (g) => g.room || '—' },
                {
                  key: 'studentCount',
                  header: 'O‘quvchilar',
                  align: 'center',
                  render: (g) => (
                    <span className={g.capacity && g.studentCount >= g.capacity ? 'ui-amount--debt' : undefined}>
                      {g.studentCount}
                      {g.capacity ? ` / ${g.capacity}` : ''}
                    </span>
                  ),
                },
                { key: 'status', header: 'Holat', render: (g) => <StatusBadge map={GROUP_STATUS} value={g.status} /> },
              ]}
            />
            <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onChange={(page) => setParams({ page })} />
          </>
        )}
      </Card>
      {creating && (
        <GroupFormModal
          defaults={params.courseId ? { courseId: params.courseId } : undefined}
          onClose={() => setCreating(false)}
          onSaved={(saved) => navigate(`/admin/groups/${saved.id}`)}
        />
      )}
    </>
  )
}
