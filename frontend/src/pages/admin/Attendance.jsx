import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, CalendarX, CheckCheck, ChevronLeft, ChevronRight, Save, Trash2, UsersRound } from 'lucide-react'
import { attendanceApi, groupsApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useApi } from '../../hooks/useApi.js'
import { useListParams } from '../../hooks/useListParams.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useToast } from '../../context/ToastContext.jsx'
import { useConfirm } from '../../context/ConfirmContext.jsx'
import {
  Alert, Badge, Button, Card, DataTable, EmptyState, ErrorState, Field, Input, PageHeader, Select, Skeleton, TabPanel, Tabs,
} from '../../components/ui/index.js'
import { formatDate, formatLongDate, formatPeriod, formatSchedule, todayIso } from '../../utils/format.js'
import { ATTENDANCE_STATUS, WEEKDAYS } from '../../utils/labels.js'
import { isoWeekday, latestLessonDay, shiftLessonDay } from '../../utils/lessonDays.js'

const DEFAULTS = { tab: 'mark', groupId: '', date: '', period: '' }
const BREADCRUMBS = [{ label: 'Boshqaruv', to: '/admin/dashboard' }, { label: 'Davomat' }]
const STATUSES = ['present', 'late', 'absent']
const SYMBOL = { present: '✓', late: 'K', absent: '✗' }

/** /admin/attendance — mark attendance by group and day, history, monthly report (TZ §11). */
export default function Attendance() {
  useDocumentTitle('Davomat')
  const confirm = useConfirm()
  const [params, setParams] = useListParams(DEFAULTS)
  const groups = useApi((o) => groupsApi.options({}, o))
  const dirtyRef = useRef(false)
  const today = todayIso()

  const list = groups.data ?? []
  const group = list.find((g) => g.id === Number(params.groupId)) ?? null
  const date = params.date || latestLessonDay(today, group?.lessonDays)
  const period = params.period || date.slice(0, 7)

  /** Leaving a sheet with unsaved marks asks first. */
  const guarded = async (patch) => {
    if (dirtyRef.current) {
      const ok = await confirm({
        title: 'O‘zgarishlar saqlanmagan',
        message: 'Belgilangan davomat hali saqlanmadi. Saqlamasdan davom etilsinmi?',
        confirmLabel: 'Saqlamasdan davom etish',
        tone: 'danger',
      })
      if (!ok) return
    }
    dirtyRef.current = false
    setParams(patch)
  }

  const active = list.filter((g) => g.status !== 'finished')
  const finished = list.filter((g) => g.status === 'finished')

  return (
    <>
      <PageHeader breadcrumbs={BREADCRUMBS} title="Davomat" description="Guruh va sanani tanlab, har bir o‘quvchini belgilang: keldi, kechikdi yoki kelmadi." />
      <Card padded={false}>
        <div className="att-toolbar">
          <Field label="Guruh" className="att-toolbar__group">
            <Select value={params.groupId} onChange={(e) => guarded({ groupId: e.target.value, date: '', period: '' })} disabled={groups.loading && !groups.data}>
              <option value="">Guruhni tanlang</option>
              {active.length > 0 && (
                <optgroup label="Faol guruhlar">
                  {active.map((g) => (
                    <option key={g.id} value={g.id}>{g.name} · {g.courseName}</option>
                  ))}
                </optgroup>
              )}
              {finished.length > 0 && (
                <optgroup label="Tugagan guruhlar">
                  {finished.map((g) => (
                    <option key={g.id} value={g.id}>{g.name} · {g.courseName}</option>
                  ))}
                </optgroup>
              )}
            </Select>
          </Field>
          {group && (
            <p className="att-toolbar__info">
              <strong>{formatSchedule(group.lessonDays, group.startTime, group.endTime)}</strong>
              <span>{[group.teacherName, group.room && `${group.room}-xona`, `${group.studentCount} nafar o‘quvchi`].filter(Boolean).join(' · ')}</span>
              <Link className="ui-link" to={`/admin/groups/${group.id}`}>Guruh sahifasi</Link>
            </p>
          )}
        </div>

        {groups.error && !groups.data ? (
          <ErrorState message={groups.error} onRetry={groups.reload} />
        ) : groups.data && list.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title="Hali guruh yo‘q"
            description="Davomat guruh bo‘yicha yuritiladi. Avval guruh yarating va o‘quvchilarni qo‘shing."
            action={<Button as={Link} to="/admin/groups">Guruhlarga o‘tish</Button>}
          />
        ) : !group ? (
          <EmptyState icon={CalendarCheck} title="Guruhni tanlang" description="Davomatni belgilash, tarix va oylik hisobot tanlangan guruh bo‘yicha ko‘rsatiladi." />
        ) : (
          <>
            <div className="card-tabs">
              <Tabs
                label="Davomat bo‘limlari"
                value={params.tab}
                onChange={(tab) => guarded({ tab })}
                tabs={[
                  { value: 'mark', label: 'Belgilash' },
                  { value: 'history', label: 'Tarix' },
                  { value: 'report', label: 'Oylik hisobot' },
                ]}
              />
            </div>
            {params.tab === 'history' ? (
              <TabPanel value="history">
                <HistoryTab group={group} onOpenDay={(day) => setParams({ tab: 'mark', date: day })} />
              </TabPanel>
            ) : params.tab === 'report' ? (
              <TabPanel value="report">
                <ReportTab group={group} period={period} today={today} onPeriodChange={(p) => setParams({ period: p })} />
              </TabPanel>
            ) : (
              <TabPanel value="mark">
                <MarkTab group={group} date={date} today={today} dirtyRef={dirtyRef} onDateChange={(d) => guarded({ date: d })} />
              </TabPanel>
            )}
          </>
        )}
      </Card>
    </>
  )
}

// ── Marking ──────────────────────────────────────────────────────────────────

function MarkTab({ group, date, today, dirtyRef, onDateChange }) {
  const [version, setVersion] = useState(0)
  const { data: sheet, error, loading, reload, setData } = useApi((o) => attendanceApi.sheet(group.id, date, o), [group.id, date])
  const future = date > today
  const next = shiftLessonDay(date, group.lessonDays, 1)
  const lessonDayNames = group.lessonDays.map((d) => WEEKDAYS[d - 1].label.toLowerCase()).join(', ')

  return (
    <div className="att-marking">
      <div className="att-date">
        <Button variant="secondary" size="sm" icon={ChevronLeft} onClick={() => onDateChange(shiftLessonDay(date, group.lessonDays, -1))}>
          Oldingi dars
        </Button>
        <label className="att-date__pick">
          <span className="sr-only">Dars sanasi</span>
          <Input type="date" value={date} max={today} onChange={(e) => e.target.value && onDateChange(e.target.value)} />
        </label>
        <Button variant="secondary" size="sm" iconRight={ChevronRight} onClick={() => onDateChange(next)} disabled={next > today}>
          Keyingi dars
        </Button>
        {date !== today && (
          <Button variant="ghost" size="sm" onClick={() => onDateChange(today)}>
            Bugun
          </Button>
        )}
        <strong className="att-date__label">{formatLongDate(date)}</strong>
      </div>

      {future ? (
        <Alert tone="warning">Kelajakdagi sana uchun davomat yozib bo‘lmaydi.</Alert>
      ) : (
        sheet && !sheet.isLessonDay && sheet.date === date && (
          <Alert tone="info">
            Bu kun guruhning dars kuni emas ({lessonDayNames}). Qo‘shimcha dars bo‘lgan bo‘lsa, davomatni baribir saqlash mumkin.
          </Alert>
        )
      )}

      {error && !sheet ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading || !sheet || sheet.date !== date ? (
        <div className="att-list" aria-busy="true">
          {[1, 2, 3].map((i) => <Skeleton key={i} height={52} />)}
        </div>
      ) : (
        <SheetEditor
          key={`${sheet.group.id}:${sheet.date}:${version}`}
          sheet={sheet}
          disabled={future}
          dirtyRef={dirtyRef}
          onSaved={(updated) => {
            setData(updated)
            setVersion((v) => v + 1)
          }}
          onRemoved={() => {
            setVersion((v) => v + 1)
            reload()
          }}
        />
      )}
    </div>
  )
}

const marksFrom = (sheet) => Object.fromEntries(sheet.students.map((s) => [s.id, { status: s.status ?? '', note: s.note ?? '' }]))

function SheetEditor({ sheet, disabled, dirtyRef, onSaved, onRemoved }) {
  const toast = useToast()
  const confirm = useConfirm()
  const initial = useMemo(() => marksFrom(sheet), [sheet])
  const [marks, setMarks] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const dirty = JSON.stringify(marks) !== JSON.stringify(initial)

  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty, dirtyRef])
  useEffect(() => () => {
    dirtyRef.current = false
  }, [dirtyRef])
  useEffect(() => {
    if (!dirty) return undefined
    const warn = (e) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const counts = { present: 0, late: 0, absent: 0, none: 0 }
  for (const m of Object.values(marks)) counts[m.status || 'none'] += 1

  const setMark = (id, patch) => {
    setFormError('')
    setMarks((all) => ({ ...all, [id]: { ...all[id], ...patch } }))
  }
  const allPresent = () => {
    setFormError('')
    setMarks((all) => Object.fromEntries(Object.entries(all).map(([id, m]) => [id, { ...m, status: 'present' }])))
  }

  const save = async () => {
    const records = sheet.students
      .filter((s) => marks[s.id].status)
      .map((s) => ({ studentId: s.id, status: marks[s.id].status, note: marks[s.id].note }))
    if (!records.length) {
      setFormError('Kamida bitta o‘quvchini belgilang.')
      return
    }
    if (counts.none > 0) {
      const ok = await confirm({
        title: `${counts.none} nafar o‘quvchi belgilanmagan`,
        message: 'Faqat belgilangan o‘quvchilar saqlanadi. Qolganlarini keyinroq belgilashingiz mumkin.',
        confirmLabel: 'Saqlash',
      })
      if (!ok) return
    }
    setSaving(true)
    setFormError('')
    try {
      const updated = await attendanceApi.save({ groupId: sheet.group.id, date: sheet.date, records })
      dirtyRef.current = false
      toast.success(`Davomat saqlandi: ${formatDate(sheet.date)}.`)
      onSaved(updated)
    } catch (err) {
      setFormError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const removeDay = async () => {
    const ok = await confirm({
      title: 'Shu kunning davomati o‘chirilsinmi?',
      message: `${sheet.group.name}, ${formatDate(sheet.date)}: barcha belgilar o‘chiriladi. Xato kiritilgan kun uchun ishlating.`,
      confirmLabel: 'O‘chirish',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await attendanceApi.removeDay(sheet.group.id, sheet.date)
      dirtyRef.current = false
      toast.success('Kun davomati o‘chirildi.')
      onRemoved()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  if (!sheet.students.length) {
    return (
      <EmptyState
        compact
        icon={UsersRound}
        title="Bu sanada guruhda o‘quvchi yo‘q"
        description="Davomat shu kuni guruhga a’zo bo‘lgan o‘quvchilar uchun yoziladi."
        action={<Button as={Link} size="sm" variant="secondary" to={`/admin/groups/${sheet.group.id}`}>O‘quvchi qo‘shish</Button>}
      />
    )
  }

  return (
    <>
      <div className="att-summary">
        <span className="att-summary__counts" aria-live="polite">
          {STATUSES.map((s) => (
            <Badge key={s} tone={ATTENDANCE_STATUS[s].tone}>
              {ATTENDANCE_STATUS[s].label}: {counts[s]}
            </Badge>
          ))}
          {counts.none > 0 && <Badge tone="neutral">Belgilanmagan: {counts.none}</Badge>}
          {sheet.saved && !dirty && <Badge tone="info">Saqlangan</Badge>}
        </span>
        <span className="att-summary__actions">
          <Button size="sm" variant="secondary" icon={CheckCheck} onClick={allPresent} disabled={disabled || saving}>
            Hammasi keldi
          </Button>
          {sheet.saved && (
            <Button size="sm" variant="ghost" icon={Trash2} onClick={removeDay} disabled={saving} aria-label="Shu kunning davomatini o‘chirish" title="Kunni o‘chirish" />
          )}
        </span>
      </div>

      <ul className="att-list" aria-label="O‘quvchilar davomati">
        {sheet.students.map((s, index) => (
          <AttendanceRow key={s.id} index={index + 1} student={s} mark={marks[s.id]} disabled={disabled || saving} onChange={(patch) => setMark(s.id, patch)} />
        ))}
      </ul>

      <div className={`att-savebar${dirty ? ' is-dirty' : ''}`}>
        {formError ? <Alert>{formError}</Alert> : <span className="ui-muted">{dirty ? 'O‘zgarishlar hali saqlanmagan.' : sheet.saved ? 'Barcha o‘zgarishlar saqlangan.' : 'Belgilab, saqlang.'}</span>}
        <Button icon={Save} onClick={save} loading={saving} disabled={disabled || (!dirty && sheet.saved)}>
          Davomatni saqlash
        </Button>
      </div>
    </>
  )
}

function AttendanceRow({ index, student, mark, disabled, onChange }) {
  const nameId = useId()
  const showNote = mark.status === 'absent' || mark.status === 'late' || mark.note
  return (
    <li className="att-row">
      <span className="att-row__name" id={nameId}>
        <span className="att-row__index" aria-hidden="true">{index}</span>
        <span>
          <Link className="ui-link" to={`/admin/students/${student.id}`}>{student.fullName}</Link>
          <span className="ui-sub">{student.phone}</span>
        </span>
      </span>
      <span className="att-row__choices" role="radiogroup" aria-labelledby={nameId}>
        {STATUSES.map((status) => (
          <label key={status} className={`att-choice att-choice--${status}`}>
            <input
              type="radio"
              name={`attendance-${student.id}`}
              value={status}
              checked={mark.status === status}
              disabled={disabled}
              onChange={() => onChange({ status })}
            />
            <span>{ATTENDANCE_STATUS[status].label}</span>
          </label>
        ))}
      </span>
      {showNote && (
        <Input
          className="att-row__note"
          value={mark.note}
          onChange={(e) => onChange({ note: e.target.value })}
          placeholder="Izoh (masalan: kasal)"
          aria-label={`${student.fullName}: izoh`}
          maxLength={300}
          disabled={disabled}
        />
      )}
    </li>
  )
}

// ── History ──────────────────────────────────────────────────────────────────

function HistoryTab({ group, onOpenDay }) {
  const { data, loading, error, reload } = useApi((o) => attendanceApi.history(group.id, o), [group.id])
  if (error && !data) return <ErrorState message={error} onRetry={reload} />
  return (
    <DataTable
      caption="Davomat tarixi"
      loading={loading}
      rows={data?.days ?? []}
      rowKey="date"
      onRowClick={(d) => onOpenDay(d.date)}
      empty={<EmptyState compact icon={CalendarX} title="Hali davomat yozilmagan" description="“Belgilash” bo‘limida birinchi darsni belgilang." />}
      columns={[
        { key: 'date', header: 'Sana', primary: true, render: (d) => formatLongDate(d.date) },
        { key: 'present', header: 'Keldi', align: 'center' },
        { key: 'late', header: 'Kechikdi', align: 'center' },
        { key: 'absent', header: 'Kelmadi', align: 'center', render: (d) => (d.absent ? <strong className="text-danger">{d.absent}</strong> : 0) },
        { key: 'total', header: 'Jami', align: 'center' },
        { key: 'rate', header: 'Qatnashish', align: 'right', render: (d) => <RateBar value={d.rate} /> },
      ]}
    />
  )
}

function RateBar({ value }) {
  if (value === null || value === undefined) return '—'
  const tone = value >= 85 ? 'good' : value >= 60 ? 'mid' : 'low'
  return (
    <span className={`rate rate--${tone}`}>
      <span className="rate__bar" aria-hidden="true"><span style={{ width: `${value}%` }} /></span>
      {value}%
    </span>
  )
}

// ── Monthly report ───────────────────────────────────────────────────────────

const SHORT_DAY = (iso) => WEEKDAYS[isoWeekday(iso) - 1].short

function ReportTab({ group, period, today, onPeriodChange }) {
  const { data, loading, error, reload } = useApi((o) => attendanceApi.report(group.id, period, o), [group.id, period])

  return (
    <div className="att-report">
      <div className="att-report__head">
        <label className="att-date__pick">
          <span className="sr-only">Oy</span>
          <Input type="month" value={period} max={today.slice(0, 7)} onChange={(e) => e.target.value && onPeriodChange(e.target.value)} />
        </label>
        <strong>{formatPeriod(period)}</strong>
        <span className="att-legend" aria-label="Belgilar">
          {STATUSES.map((s) => (
            <span key={s}>
              <span className={`att-mark att-mark--${s}`} aria-hidden="true">{SYMBOL[s]}</span> {ATTENDANCE_STATUS[s].label}
            </span>
          ))}
        </span>
      </div>
      {error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading || !data ? (
        <Skeleton height={160} />
      ) : data.dates.length === 0 ? (
        <EmptyState compact icon={CalendarX} title={`${formatPeriod(period)} oyida davomat yozilmagan`} description="Boshqa oyni tanlang yoki “Belgilash” bo‘limida darsni belgilang." />
      ) : (
        <>
          <div className="report-totals">
            <span>Darslar: <strong>{data.dates.length}</strong></span>
            <span>Keldi: <strong>{data.totals.present}</strong></span>
            <span>Kechikdi: <strong>{data.totals.late}</strong></span>
            <span>Kelmadi: <strong>{data.totals.absent}</strong></span>
            <span>O‘rtacha qatnashish: <strong>{data.totals.rate === null ? '—' : `${data.totals.rate}%`}</strong></span>
          </div>
          <div className="report-scroll" tabIndex={0} role="region" aria-label={`${group.name}: ${formatPeriod(period)} davomat jadvali`}>
            <table className="report-matrix">
              <caption className="sr-only">{group.name}: {formatPeriod(period)} oyi davomati</caption>
              <thead>
                <tr>
                  <th scope="col" className="report-matrix__name">O‘quvchi</th>
                  {data.dates.map((d) => (
                    <th key={d} scope="col" className="report-matrix__day" title={formatLongDate(d)}>
                      <span>{Number(d.slice(8))}</span>
                      <small>{SHORT_DAY(d)}</small>
                    </th>
                  ))}
                  <th scope="col" className="report-matrix__num report-matrix__sep">Keldi</th>
                  <th scope="col" className="report-matrix__num">Kechikdi</th>
                  <th scope="col" className="report-matrix__num">Kelmadi</th>
                  <th scope="col" className="report-matrix__num">%</th>
                </tr>
              </thead>
              <tbody>
                {data.students.map((s) => (
                  <tr key={s.id}>
                    <th scope="row" className="report-matrix__name">
                      <Link className="ui-link" to={`/admin/students/${s.id}`}>{s.fullName}</Link>
                    </th>
                    {s.days.map((status, i) => (
                      <td key={data.dates[i]} className="report-matrix__day">
                        {status ? (
                          <span className={`att-mark att-mark--${status}`} title={ATTENDANCE_STATUS[status].label}>
                            <span aria-hidden="true">{SYMBOL[status]}</span>
                            <span className="sr-only">{ATTENDANCE_STATUS[status].label}</span>
                          </span>
                        ) : (
                          <span className="att-mark att-mark--none" title="Belgilanmagan">
                            <span aria-hidden="true">·</span>
                            <span className="sr-only">belgilanmagan</span>
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="report-matrix__num report-matrix__sep">{s.present}</td>
                    <td className="report-matrix__num">{s.late}</td>
                    <td className="report-matrix__num">{s.absent ? <strong className="text-danger">{s.absent}</strong> : 0}</td>
                    <td className="report-matrix__num">{s.rate === null ? '—' : `${s.rate}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
