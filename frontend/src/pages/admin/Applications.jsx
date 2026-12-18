import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Inbox, Phone, Trash2, UserPlus } from 'lucide-react'
import { applicationsApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useForm } from '../../hooks/useForm.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import {
  Button, Card, DataTable, EmptyState, ErrorState, Field, InfoList, Modal, PageHeader, Pagination, SearchInput, Select, Skeleton, StatusBadge, Tabs,
  Textarea, Toolbar,
} from '../../components/ui/index.js'
import FormModal from '../../components/admin/forms/FormModal.jsx'
import StudentFormModal from '../../components/admin/forms/StudentFormModal.jsx'
import { formatDateTime } from '../../utils/format.js'
import { APPLICATION_STATUS } from '../../utils/labels.js'

const DEFAULTS = { page: 1, q: '', status: '', id: '' }
const PAGE_SIZE = 20
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Arizalar' }]
const STATUSES = ['new', 'review', 'accepted', 'rejected']

/** /admin/applications — applications from the website (TZ §13). ?id= opens one. */
export default function Applications() {
  useDocumentTitle('Arizalar')
  const [params, setParams] = useListParams(DEFAULTS)
  const { id: openId, ...filters } = params
  const [converting, setConverting] = useState(null)
  const { data, loading, error, reload } = useApi((o) => applicationsApi.list({ ...filters, pageSize: PAGE_SIZE }, o), [filters])

  // Opening or closing a record keeps the list where it was.
  const setOpen = (id) => setParams({ id: id ?? '', page: params.page })

  const counts = data?.counts
  const all = counts ? STATUSES.reduce((sum, s) => sum + counts[s], 0) : undefined
  const changed = () => reload({ silent: true })

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="Arizalar"
        description="Saytdagi formadan kelgan arizalar. Ko‘rib chiqing, holatini belgilang yoki o‘quvchiga aylantiring."
      />
      <Card padded={false}>
        <div className="card-tabs">
          <Tabs
            label="Ariza holatlari"
            value={params.status || 'all'}
            onChange={(value) => setParams({ status: value === 'all' ? '' : value })}
            tabs={[
              { value: 'all', label: 'Barchasi', count: all },
              ...STATUSES.map((s) => ({ value: s, label: APPLICATION_STATUS[s].label, count: counts?.[s] })),
            ]}
          />
        </div>
        <div role="tabpanel" aria-labelledby={`tab-${params.status || 'all'}`} id={`panel-${params.status || 'all'}`}>
          <Toolbar>
            <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="Ism, telefon yoki kurs" label="Arizalarni qidirish" />
          </Toolbar>
          {error && !data ? (
            <ErrorState message={error} onRetry={reload} />
          ) : (
            <>
              <DataTable
                caption="Arizalar ro‘yxati"
                loading={loading}
                rows={data?.items ?? []}
                onRowClick={(a) => setOpen(a.id)}
                empty={
                  params.q || params.status ? (
                    <EmptyState icon={Inbox} title="Bu bo‘limda ariza yo‘q" description={params.q ? 'Boshqa so‘z bilan qidiring.' : 'Boshqa holatni tanlang.'} />
                  ) : (
                    <EmptyState icon={Inbox} title="Hali ariza kelmagan" description="Saytdagi “Ariza qoldirish” formasidan yuborilgan arizalar shu yerda ko‘rinadi." />
                  )
                }
                columns={[
                  {
                    key: 'name',
                    header: 'Ism',
                    primary: true,
                    render: (a) => (
                      <>
                        {a.status === 'new' && <span className="dot-new" aria-label="Yangi" />}
                        {a.name}
                        <span className="ui-sub">{a.phone}</span>
                      </>
                    ),
                  },
                  { key: 'courseName', header: 'Kurs' },
                  { key: 'note', header: 'Izoh', render: (a) => (a.note ? <span className="cell-clip" title={a.note}>{a.note}</span> : '—') },
                  { key: 'createdAt', header: 'Yuborilgan', render: (a) => <span className="nowrap">{formatDateTime(a.createdAt)}</span> },
                  {
                    key: 'status',
                    header: 'Holat',
                    render: (a) => (
                      <>
                        <StatusBadge map={APPLICATION_STATUS} value={a.status} />
                        {a.studentId && <span className="ui-sub">O‘quvchi yaratilgan</span>}
                      </>
                    ),
                  },
                ]}
              />
              <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onChange={(page) => setParams({ page })} />
            </>
          )}
        </div>
      </Card>

      {openId && !converting && (
        <ApplicationModal
          id={openId}
          onClose={() => setOpen(null)}
          onChanged={changed}
          onConvert={(application) => setConverting(application)}
        />
      )}
      {converting && (
        <StudentFormModal
          application={converting}
          onClose={() => setConverting(null)}
          onSaved={() => {
            setConverting(null)
            changed()
          }}
        />
      )}
    </>
  )
}

function ApplicationModal({ id, onClose, onChanged, onConvert }) {
  const { data: application, error, reload } = useApi((o) => applicationsApi.get(id, o), [id])
  if (error && !application) {
    return (
      <Modal open onClose={onClose} title="Ariza">
        <ErrorState message={error} onRetry={reload} compact />
      </Modal>
    )
  }
  if (!application) {
    return (
      <Modal open onClose={onClose} title="Ariza">
        <Skeleton height={120} />
      </Modal>
    )
  }
  return <ApplicationForm key={application.updatedAt} application={application} onClose={onClose} onChanged={onChanged} onConvert={onConvert} />
}

function ApplicationForm({ application, onClose, onChanged, onConvert }) {
  const toast = useToast()
  const confirm = useConfirm()
  const form = useForm({ status: application.status === 'new' ? 'review' : application.status, adminNote: application.adminNote ?? '' })

  const submit = form.handleSubmit(async (v) => {
    await applicationsApi.update(application.id, v)
    toast.success('Ariza saqlandi.')
    onChanged()
    onClose()
  })

  const remove = async () => {
    const ok = await confirm({
      title: 'Ariza o‘chirilsinmi?',
      message: `${application.name} arizasi butunlay o‘chiriladi. Bu amalni qaytarib bo‘lmaydi.`,
      confirmLabel: 'O‘chirish',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await applicationsApi.remove(application.id)
      toast.success('Ariza o‘chirildi.')
      onChanged()
      onClose()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <FormModal
      title={application.name}
      description={<StatusBadge map={APPLICATION_STATUS} value={application.status} />}
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
      extraActions={
        <>
          <Button variant="ghost" icon={Trash2} onClick={remove} aria-label="Arizani o‘chirish" title="O‘chirish" disabled={form.submitting} />
          {!application.studentId && application.status !== 'rejected' && (
            <Button variant="gold" icon={UserPlus} onClick={() => onConvert(application)} disabled={form.submitting}>
              O‘quvchi yaratish
            </Button>
          )}
        </>
      }
    >
      <InfoList
        items={[
          {
            label: 'Telefon',
            value: (
              <a className="ui-link" href={`tel:${application.phone}`}>
                <Phone size={14} aria-hidden="true" /> {application.phone}
              </a>
            ),
          },
          { label: 'Kurs', value: application.courseName },
          { label: 'Yuborilgan', value: formatDateTime(application.createdAt) },
          {
            label: 'O‘quvchi',
            value: application.studentId ? (
              <Link className="ui-link" to={`/admin/students/${application.studentId}`}>{application.studentName ?? 'Profil'}</Link>
            ) : 'hali yaratilmagan',
          },
          { label: 'Arizadagi izoh', value: application.note, wide: true },
        ]}
      />
      <Field label="Holat" required error={form.errors.status}>
        <Select {...form.field('status')}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{APPLICATION_STATUS[s].label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Administrator izohi" error={form.errors.adminNote} hint="Masalan: qo‘ng‘iroq qilindi, sinov darsiga yozildi.">
        <Textarea {...form.field('adminNote')} rows={3} maxLength={1000} />
      </Field>
    </FormModal>
  )
}
