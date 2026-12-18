import { useMemo, useState } from 'react'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { groupsApi, reportsApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { Alert, Button, Card, ErrorState, Input, PageHeader, Select, Tabs } from '../../components/ui/index.js'
import {
  AttendanceReport, CoursesReport, DebtReport, RevenueReport, StudentsReport, TeachersReport,
} from '../../components/admin/reports/ReportViews.jsx'
import { rangePresets } from '../../utils/reportRanges.js'

const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Hisobotlar' }]
const DEFAULTS = { tab: 'revenue', granularity: 'month', from: '', to: '', groupId: '' }
const REPORTS = [
  { value: 'revenue', label: 'Tushum', View: RevenueReport },
  { value: 'students', label: 'O‘quvchilar', View: StudentsReport },
  { value: 'attendance', label: 'Davomat', View: AttendanceReport },
  { value: 'debt', label: 'Qarzdorlik', View: DebtReport },
  { value: 'courses', label: 'Kurslar', View: CoursesReport },
  { value: 'teachers', label: 'O‘qituvchilar', View: TeachersReport },
]
const GRANULARITY = [
  ['day', 'Kunlik'],
  ['month', 'Oylik'],
  ['year', 'Yillik'],
]
const MAX_DAILY_DAYS = 92

/** /admin/reports (TZ §15): every report from live data, with PDF and Excel export. */
export default function Reports() {
  useDocumentTitle('Hisobotlar')
  const toast = useToast()
  const [params, setParams] = useListParams(DEFAULTS)
  const { value: tab, View } = REPORTS.find((r) => r.value === params.tab) ?? REPORTS[0]
  const [busy, setBusy] = useState(null)

  const query = useMemo(() => {
    if (tab === 'debt') return {}
    const range = { from: params.from, to: params.to }
    if (tab === 'revenue') return { ...range, granularity: params.granularity }
    if (tab === 'attendance') return { ...range, groupId: params.groupId }
    return range
  }, [tab, params.from, params.to, params.granularity, params.groupId])

  // Tagged with its report, so a view never receives another report's data while switching.
  const { data, loading, error, reload } = useApi((o) => reportsApi.get(tab, query, o).then((d) => ({ tab, d })), [tab, query])
  const current = data?.tab === tab ? data.d : null
  const groups = useApi((o) => (tab === 'attendance' ? groupsApi.options({}, o) : Promise.resolve([])), [tab === 'attendance'])

  const download = async (format) => {
    setBusy(format)
    try {
      const name = await reportsApi.download(tab, query, format)
      toast.success(`${name} yuklab olindi.`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  // Date range: presets, or any two dates. The shown dates are the ones the report used.
  const shownFrom = params.from || current?.from || ''
  const shownTo = params.to || current?.to || ''
  const yearly = tab === 'revenue' && params.granularity === 'year'
  const presets = [
    ...(yearly ? [{ value: 'all', label: 'Barcha yillar', from: '', to: '' }] : []),
    ...rangePresets().filter((p) => (tab === 'revenue' && params.granularity === 'day' ? p.days <= MAX_DAILY_DAYS : true)),
  ]
  const preset = yearly && !params.from && !params.to
    ? 'all'
    : presets.find((p) => p.from === shownFrom && p.to === shownTo)?.value ?? 'custom'
  const choosePreset = (value) => {
    const p = presets.find((x) => x.value === value)
    if (p) setParams({ from: p.from, to: p.to })
  }

  return (
    <>
      <PageHeader
        breadcrumbs={BREADCRUMBS}
        title="Hisobotlar"
        description="Tushum, o‘quvchilar, davomat, qarzdorlik, kurslar va o‘qituvchilar — real ma’lumotlardan. PDF yoki Excel faylga yuklab olish mumkin."
      />
      <Card padded={false} className="report-controls">
        <div className="card-tabs">
          <Tabs
            label="Hisobot turi"
            value={tab}
            onChange={(value) => setParams({ tab: value, from: '', to: '', groupId: '', granularity: '' })}
            tabs={REPORTS}
          />
        </div>
        <div className="report-filters">
          {tab === 'revenue' && (
            <div className="segmented" role="group" aria-label="Tushum davri">
              {GRANULARITY.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={params.granularity === value}
                  onClick={() => setParams({ granularity: value, from: '', to: '' })}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {tab !== 'debt' && (
            <>
              <Select value={preset} onChange={(e) => choosePreset(e.target.value)} aria-label="Davr" className="report-filters__preset">
                {presets.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
                {preset === 'custom' && <option value="custom">Tanlangan davr</option>}
              </Select>
              <span className="report-filters__dates">
                <Input type="date" value={shownFrom} max={shownTo || undefined} onChange={(e) => setParams({ from: e.target.value })} aria-label="Boshlanish sanasi" />
                <span aria-hidden="true">–</span>
                <Input type="date" value={shownTo} min={shownFrom || undefined} onChange={(e) => setParams({ to: e.target.value })} aria-label="Tugash sanasi" />
              </span>
            </>
          )}
          {tab === 'attendance' && (
            <Select value={params.groupId} onChange={(e) => setParams({ groupId: e.target.value })} aria-label="Guruh" className="report-filters__group">
              <option value="">Barcha guruhlar</option>
              {(groups.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </Select>
          )}
          {tab === 'debt' && <p className="report-filters__note">Bugungi holat bo‘yicha: barcha qarzdor o‘quvchilar.</p>}
          <span className="report-filters__export">
            <Button variant="secondary" icon={FileText} loading={busy === 'pdf'} disabled={Boolean(busy) || !current} onClick={() => download('pdf')}>
              PDF
            </Button>
            <Button variant="secondary" icon={FileSpreadsheet} loading={busy === 'xlsx'} disabled={Boolean(busy) || !current} onClick={() => download('xlsx')}>
              Excel
            </Button>
          </span>
        </div>
      </Card>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="report-body" aria-busy={(loading && Boolean(current)) || undefined}>
        {error && current && <Alert>{error}</Alert>}
        {error && !current ? (
          <Card>
            <ErrorState message={error} onRetry={reload} />
          </Card>
        ) : (
          <View data={current} loading={!current} />
        )}
      </div>
    </>
  )
}
