import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pencil, Plus, Presentation, Trash2 } from 'lucide-react'
import { teachersApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import {
  Button, Card, DataTable, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, StatusBadge, Toolbar,
} from '../../components/ui/index.js'
import TeacherFormModal from '../../components/admin/forms/TeacherFormModal.jsx'
import { formatDate, formatNumber } from '../../utils/format.js'
import { ACTIVE_STATUS } from '../../utils/labels.js'
import { teacherDeleteMessage } from '../../utils/messages.js'

const DEFAULTS = { page: 1, q: '', status: '' }
const PAGE_SIZE = 20
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'O‘qituvchilar' }]

/** /admin/teachers (TZ §8). */
export default function Teachers() {
  useDocumentTitle('O‘qituvchilar')
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [params, setParams] = useListParams(DEFAULTS)
  const [editing, setEditing] = useState(null)
  const { data, loading, error, reload } = useApi((o) => teachersApi.list({ ...params, pageSize: PAGE_SIZE }, o), [params])

  const remove = async (teacher) => {
    const ok = await confirm({ title: 'O‘qituvchi o‘chirilsinmi?', message: teacherDeleteMessage(teacher), confirmLabel: 'O‘chirish', tone: 'danger' })
    if (!ok) return
    try {
      await teachersApi.remove(teacher.id)
      toast.success('O‘qituvchi o‘chirildi.')
      reload({ silent: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const filtered = Boolean(params.q || params.status)

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="O‘qituvchilar"
        description="O‘qituvchilar, ularning guruhlari va o‘quvchilari soni."
        actions={
          <Button icon={Plus} onClick={() => setEditing('new')}>
            O‘qituvchi qo‘shish
          </Button>
        }
      />
      <Card padded={false}>
        <Toolbar>
          <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Ism, telefon yoki mutaxassislik" label="O‘qituvchilarni qidirish" />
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
              caption="O‘qituvchilar ro‘yxati"
              loading={loading}
              rows={data?.items ?? []}
              onRowClick={(t) => navigate(`/admin/teachers/${t.id}`)}
              empty={
                filtered ? (
                  <EmptyState icon={Presentation} title="Hech narsa topilmadi" description="Qidiruv yoki filtrni o‘zgartirib ko‘ring." />
                ) : (
                  <EmptyState
                    icon={Presentation}
                    title="Hali o‘qituvchi qo‘shilmagan"
                    description="O‘qituvchilarni qo‘shing, so‘ng ularni guruhlarga tayinlang."
                    action={<Button icon={Plus} onClick={() => setEditing('new')}>O‘qituvchi qo‘shish</Button>}
                  />
                )
              }
              columns={[
                {
                  key: 'fullName',
                  header: 'O‘qituvchi',
                  primary: true,
                  render: (t) => (
                    <>
                      {t.fullName}
                      {t.specialization && <span className="ui-sub">{t.specialization}</span>}
                    </>
                  ),
                },
                { key: 'phone', header: 'Telefon', render: (t) => <span className="nowrap">{t.phone ?? '—'}</span> },
                { key: 'hiredDate', header: 'Ishga qabul qilingan', render: (t) => <span className="nowrap">{formatDate(t.hiredDate)}</span> },
                { key: 'groupCount', header: 'Guruhlar', align: 'center', render: (t) => formatNumber(t.groupCount) },
                { key: 'studentCount', header: 'O‘quvchilar', align: 'center', render: (t) => formatNumber(t.studentCount) },
                { key: 'status', header: 'Holat', render: (t) => <StatusBadge map={ACTIVE_STATUS} value={t.status} /> },
                {
                  key: 'actions',
                  header: 'Amallar',
                  align: 'right',
                  render: (t) => (
                    <span className="ui-row-actions" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="sm" icon={Pencil} aria-label={`${t.fullName}: tahrirlash`} onClick={() => setEditing(t)} />
                      <Button variant="ghost" size="sm" icon={Trash2} aria-label={`${t.fullName}: o‘chirish`} onClick={() => remove(t)} />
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
        <TeacherFormModal
          teacher={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null)
            if (editing === 'new') navigate(`/admin/teachers/${saved.id}`)
            else reload({ silent: true })
          }}
        />
      )}
    </>
  )
}
