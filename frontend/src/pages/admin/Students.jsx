import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GraduationCap, Plus } from 'lucide-react'
import { coursesApi, groupsApi, studentsApi } from '../../services/adminApi.js'
import { useApi } from '../../hooks/useApi.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import {
  Balance, Button, Card, Checkbox, DataTable, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, StatusBadge, Toolbar,
} from '../../components/ui/index.js'
import StudentFormModal from '../../components/admin/forms/StudentFormModal.jsx'
import { formatDate } from '../../utils/format.js'
import { ACTIVE_STATUS } from '../../utils/labels.js'

const DEFAULTS = { page: 1, q: '', status: '', courseId: '', groupId: '', debt: false, sort: 'name' }
const PAGE_SIZE = 20
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'O‘quvchilar' }]

/** /admin/students (TZ §7). */
export default function Students() {
  useDocumentTitle('O‘quvchilar')
  const navigate = useNavigate()
  const [params, setParams] = useListParams(DEFAULTS)
  const [creating, setCreating] = useState(false)
  const { data, loading, error, reload } = useApi((o) => studentsApi.list({ ...params, pageSize: PAGE_SIZE }, o), [params])
  const courses = useApi((o) => coursesApi.options({}, o))
  const groups = useApi((o) => groupsApi.options({}, o))

  const filtered = Boolean(params.q || params.status || params.courseId || params.groupId || params.debt)
  const groupOptions = (groups.data ?? []).filter((g) => !params.courseId || g.courseId === Number(params.courseId))

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="O‘quvchilar"
        description={data ? `Jami ${data.total} nafar${filtered ? ' (filtr bo‘yicha)' : ''}.` : 'O‘quvchilar ro‘yxati, guruhlari va to‘lov holati.'}
        actions={
          <Button icon={Plus} onClick={() => setCreating(true)}>
            O‘quvchi qo‘shish
          </Button>
        }
      />
      <Card padded={false}>
        <Toolbar
          actions={
            <Select value={params.sort} onChange={(e) => setParams({ sort: e.target.value })} aria-label="Saralash">
              <option value="name">Ism bo‘yicha</option>
              <option value="newest">Avval yangilari</option>
              <option value="debt">Qarzi ko‘plari</option>
            </Select>
          }
        >
          <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Ism yoki telefon raqami" label="O‘quvchilarni qidirish" />
          <Select value={params.status} onChange={(e) => setParams({ status: e.target.value })} aria-label="Holat bo‘yicha filtr">
            <option value="">Barcha holatlar</option>
            <option value="active">Faol</option>
            <option value="inactive">Nofaol</option>
          </Select>
          <Select value={params.courseId} onChange={(e) => setParams({ courseId: e.target.value, groupId: '' })} aria-label="Kurs bo‘yicha filtr">
            <option value="">Barcha kurslar</option>
            {(courses.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Select value={params.groupId} onChange={(e) => setParams({ groupId: e.target.value })} aria-label="Guruh bo‘yicha filtr">
            <option value="">Barcha guruhlar</option>
            {groupOptions.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </Select>
          <Checkbox id="students-debt" label="Faqat qarzdorlar" checked={params.debt} onChange={(debt) => setParams({ debt })} />
        </Toolbar>
        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (
          <>
            <DataTable
              caption="O‘quvchilar ro‘yxati"
              loading={loading}
              rows={data?.items ?? []}
              onRowClick={(s) => navigate(`/admin/students/${s.id}`)}
              empty={
                filtered ? (
                  <EmptyState icon={GraduationCap} title="Hech narsa topilmadi" description="Qidiruv yoki filtrlarni o‘zgartirib ko‘ring." />
                ) : (
                  <EmptyState
                    icon={GraduationCap}
                    title="Hali o‘quvchi qo‘shilmagan"
                    description="O‘quvchini qo‘shing va guruhga biriktiring: oylik to‘lov avtomatik hisoblanadi."
                    action={<Button icon={Plus} onClick={() => setCreating(true)}>O‘quvchi qo‘shish</Button>}
                  />
                )
              }
              columns={[
                { key: 'fullName', header: 'O‘quvchi', primary: true, render: (s) => (<>{s.fullName}<span className="ui-sub">{s.phone}</span></>) },
                {
                  key: 'groups',
                  header: 'Guruh / kurs',
                  render: (s) =>
                    s.groups.length ? (
                      <span className="ui-chips">
                        {s.groups.map((g) => (
                          <Link key={g.id} to={`/admin/groups/${g.id}`} className="ui-chip" title={g.courseName} onClick={(e) => e.stopPropagation()}>
                            {g.name}
                          </Link>
                        ))}
                      </span>
                    ) : (
                      <span className="ui-muted">Guruhsiz</span>
                    ),
                },
                { key: 'enrolledDate', header: 'Ro‘yxatdan o‘tgan', render: (s) => <span className="nowrap">{formatDate(s.enrolledDate)}</span> },
                { key: 'balance', header: 'Balans', align: 'right', render: (s) => <Balance value={s.balance} /> },
                { key: 'status', header: 'Holat', render: (s) => <StatusBadge map={ACTIVE_STATUS} value={s.status} /> },
              ]}
            />
            <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onChange={(page) => setParams({ page })} />
          </>
        )}
      </Card>
      {creating && (
        <StudentFormModal
          onClose={() => setCreating(false)}
          onSaved={(saved) => navigate(`/admin/students/${saved.id}`)}
        />
      )}
    </>
  )
}
