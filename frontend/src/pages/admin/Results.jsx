import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, FileBadge, Globe, Pencil, Plus, Trash2 } from 'lucide-react'
import { resultsApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import {
  Button, Card, Checkbox, DataTable, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Toolbar,
} from '../../components/ui/index.js'
import ResultFormModal from '../../components/admin/forms/ResultFormModal.jsx'
import { formatDate } from '../../utils/format.js'
import { formatScore } from '../../utils/results.js'
import { CEFR_LEVELS, EXAM_TYPES, SKILLS, examTypeLabel, resultMark, resultTitle } from '../../utils/labels.js'

const DEFAULTS = { page: 1, q: '', type: '', cefr: '', published: false }
const PAGE_SIZE = 20
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Imtihon natijalari' }]

/** /admin/results — exam results (TZ §14). */
export default function Results() {
  useDocumentTitle('Imtihon natijalari')
  const toast = useToast()
  const confirm = useConfirm()
  const [params, setParams] = useListParams(DEFAULTS)
  const [modal, setModal] = useState(null)
  const { data, loading, error, reload } = useApi((o) => resultsApi.list({ ...params, pageSize: PAGE_SIZE }, o), [params])
  const filtered = Boolean(params.q || params.type || params.cefr || params.published)

  const saved = () => {
    setModal(null)
    reload({ silent: true })
  }

  const remove = async (r) => {
    const ok = await confirm({
      title: 'Natija o‘chirilsinmi?',
      message: `${r.studentName}: ${resultTitle(r)}, ${formatDate(r.examDate)}. Bu amalni qaytarib bo‘lmaydi.`,
      confirmLabel: 'O‘chirish',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await resultsApi.remove(r.id)
      toast.success('Natija o‘chirildi.')
      reload({ silent: true })
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="Imtihon natijalari"
        description="CEFR, IELTS, Milliy sertifikat va boshqa yutuqlar: ballar, daraja va sertifikat surati. Belgilangan natijalar saytda chiqadi."
        actions={<Button icon={Plus} onClick={() => setModal({})}>Natija qo‘shish</Button>}
      />

      <div className="cefr-strip" role="group" aria-label="CEFR darajalari bo‘yicha">
        {CEFR_LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            aria-pressed={params.cefr === level}
            onClick={() => setParams({ cefr: params.cefr === level ? '' : level })}
          >
            <strong>{level}</strong>
            <span>{data?.levels?.[level] ?? 0} ta natija</span>
          </button>
        ))}
      </div>

      <Card padded={false}>
        <Toolbar>
          <SearchInput value={params.q} onChange={(q) => setParams({ q })} placeholder="O‘quvchi, telefon yoki imtihon" label="Natijalarni qidirish" />
          <Select value={params.type} onChange={(e) => setParams({ type: e.target.value })} aria-label="Imtihon turi bo‘yicha filtr">
            <option value="">Barcha turlar</option>
            {EXAM_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.short}</option>
            ))}
          </Select>
          <Select value={params.cefr} onChange={(e) => setParams({ cefr: e.target.value })} aria-label="CEFR darajasi bo‘yicha filtr">
            <option value="">Barcha darajalar</option>
            {CEFR_LEVELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </Select>
          <Checkbox id="results-public" label="Faqat saytdagilar" checked={params.published} onChange={(published) => setParams({ published })} />
        </Toolbar>
        {error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : (
          <>
            <DataTable
              caption="Imtihon natijalari"
              loading={loading}
              rows={data?.items ?? []}
              onRowClick={(r) => setModal({ result: r })}
              empty={
                filtered ? (
                  <EmptyState icon={Award} title="Hech narsa topilmadi" description="Qidiruv yoki filtrlarni o‘zgartirib ko‘ring." />
                ) : (
                  <EmptyState
                    icon={Award}
                    title="Hali natija kiritilmagan"
                    description="Imtihon natijalarini kiriting: o‘quvchi profilida ham ko‘rinadi."
                    action={<Button icon={Plus} onClick={() => setModal({})}>Natija qo‘shish</Button>}
                  />
                )
              }
              columns={[
                {
                  key: 'student',
                  header: 'O‘quvchi',
                  primary: true,
                  render: (r) => (
                    <>
                      <Link className="ui-link" to={`/admin/students/${r.studentId}`} onClick={(e) => e.stopPropagation()}>{r.studentName}</Link>
                      <span className="ui-sub">
                        {resultTitle(r)} · {formatDate(r.examDate)}
                        {r.certificateUrl && (
                          <span className="cert-mark" title="Sertifikat surati yuklangan">
                            <FileBadge size={13} aria-hidden="true" /> sertifikat bor
                          </span>
                        )}
                      </span>
                    </>
                  ),
                },
                { key: 'examType', header: 'Turi', render: (r) => <span className="type-chip" data-type={r.examType}>{examTypeLabel(r.examType)}</span> },
                ...SKILLS.map((s) => ({ key: s.key, header: s.label, align: 'center', render: (r) => <span className="score-cell">{formatScore(r[s.key])}</span> })),
                { key: 'overall', header: 'Umumiy', align: 'center', render: (r) => <strong className="score-cell">{formatScore(r.overall)}</strong> },
                { key: 'mark', header: 'Daraja', align: 'center', render: (r) => (resultMark(r) ? <span className="cefr-badge">{resultMark(r)}</span> : '—') },
                { key: 'isPublic', header: 'Sayt', render: (r) => (r.isPublic ? <span className="public-mark"><Globe size={14} aria-hidden="true" /> Saytda</span> : <span className="ui-muted">Yo‘q</span>) },
                {
                  key: 'actions',
                  header: 'Amallar',
                  align: 'right',
                  render: (r) => (
                    <span className="ui-row-actions">
                      <Button variant="ghost" size="sm" icon={Pencil} aria-label={`${r.studentName}: tahrirlash`} title="Tahrirlash" onClick={(e) => { e.stopPropagation(); setModal({ result: r }) }} />
                      <Button variant="ghost" size="sm" icon={Trash2} aria-label={`${r.studentName}: o‘chirish`} title="O‘chirish" onClick={(e) => { e.stopPropagation(); remove(r) }} />
                    </span>
                  ),
                },
              ]}
            />
            <Pagination page={params.page} pageSize={PAGE_SIZE} total={data?.total ?? 0} onChange={(page) => setParams({ page })} />
          </>
        )}
      </Card>

      {modal && <ResultFormModal result={modal.result} onClose={() => setModal(null)} onSaved={saved} onChanged={() => reload({ silent: true })} />}
    </>
  )
}
