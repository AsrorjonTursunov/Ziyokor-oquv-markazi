import { Link } from 'react-router-dom'
import { ChartCard } from './charts/ChartCard.jsx'
import { ColumnChart, RankedBars, TrendChart } from './charts/LazyCharts.jsx'
import {
  CHART_COLORS, compactMoney, formatMoney, formatNumber, formatRate, longPeriod, shortPeriod,
} from '../../utils/chartFormat.js'

const reportLink = (tab) => (
  <Link className="chart-link" to={`/admin/reports?tab=${tab}`}>
    Hisobot
  </Link>
)
// The dashboard shows the largest courses; the rest are summed up (the table lists all).
const TOP_COURSES = 7
function topCourses(courses) {
  if (courses.length <= TOP_COURSES + 1) return courses
  const rest = courses.slice(TOP_COURSES)
  return [
    ...courses.slice(0, TOP_COURSES),
    { id: 'rest', name: `Boshqa ${rest.length} ta kurs`, students: rest.reduce((sum, c) => sum + c.students, 0) },
  ]
}
const percent = (v) => (v === null || v === undefined ? '—' : `${String(v).replace('.', ',')}%`)

/** The four dashboard charts (TZ §6), from the live series in the dashboard summary. */
export function DashboardCharts({ charts, loading }) {
  const revenue = charts?.revenue ?? []
  const students = charts?.students ?? []
  const attendance = (charts?.attendance ?? []).map((m) => ({ ...m, percent: m.rate === null ? null : Math.round(m.rate * 1000) / 10 }))
  const courses = charts?.courses ?? []

  return (
    <>
      <ChartCard
        title="Oylik daromad"
        description="Oxirgi 12 oyda qabul qilingan to‘lovlar"
        loading={loading}
        actions={reportLink('revenue')}
        empty={!revenue.some((m) => m.total > 0)}
        emptyText="To‘lovlar qabul qilingach, oylik tushum shu yerda chiziladi."
        table={{
          rowKey: 'period',
          rows: revenue,
          columns: [
            { key: 'period', header: 'Oy', primary: true, render: (r) => longPeriod(r.period) },
            { key: 'total', header: 'Tushum', align: 'right', render: (r) => formatMoney(r.total) },
            { key: 'count', header: 'To‘lovlar soni', align: 'right', render: (r) => formatNumber(r.count) },
          ],
        }}
      >
        <ColumnChart
          data={revenue}
          xKey="period"
          series={[{ key: 'total', label: 'tushum', color: CHART_COLORS.green }]}
          formatX={shortPeriod}
          formatLabel={longPeriod}
          formatTick={compactMoney}
          formatValue={(v) => formatMoney(v)}
          extra={(r) => [{ label: 'ta to‘lov', value: formatNumber(r.count) }]}
        />
      </ChartCard>

      <ChartCard
        title="O‘quvchilar soni o‘zgarishi"
        description="Har oyda guruhlarda o‘qigan o‘quvchilar"
        loading={loading}
        actions={reportLink('students')}
        empty={!students.some((m) => m.studying > 0)}
        emptyText="O‘quvchilar guruhlarga qo‘shilgach, o‘zgarish shu yerda ko‘rinadi."
        table={{
          rowKey: 'period',
          rows: students,
          columns: [
            { key: 'period', header: 'Oy', primary: true, render: (r) => longPeriod(r.period) },
            { key: 'studying', header: 'O‘qiganlar', align: 'right', render: (r) => formatNumber(r.studying) },
            { key: 'joined', header: 'Yangi', align: 'right', render: (r) => formatNumber(r.joined) },
            { key: 'left', header: 'Ketganlar', align: 'right', render: (r) => formatNumber(r.left) },
          ],
        }}
      >
        <TrendChart
          data={students}
          xKey="period"
          series={[{ key: 'studying', label: 'o‘quvchi o‘qigan', color: CHART_COLORS.green }]}
          formatX={shortPeriod}
          formatLabel={longPeriod}
          formatValue={(v) => formatNumber(v)}
          extra={(r) => [
            { label: 'yangi ro‘yxatdan o‘tgan', value: formatNumber(r.joined) },
            { label: 'ketgan', value: formatNumber(r.left) },
          ]}
        />
      </ChartCard>

      <ChartCard
        title="Davomat statistikasi"
        description="Oxirgi 6 oy: darsga kelganlar ulushi (kechikkanlar ham)"
        loading={loading}
        actions={reportLink('attendance')}
        empty={!attendance.some((m) => m.marks > 0)}
        emptyText="Davomat belgilangach, oylik ko‘rsatkich shu yerda chiziladi."
        table={{
          rowKey: 'period',
          rows: attendance,
          columns: [
            { key: 'period', header: 'Oy', primary: true, render: (r) => longPeriod(r.period) },
            { key: 'rate', header: 'Davomat', align: 'right', render: (r) => formatRate(r.rate) },
            { key: 'present', header: 'Keldi', align: 'right', render: (r) => formatNumber(r.present) },
            { key: 'late', header: 'Kechikdi', align: 'right', render: (r) => formatNumber(r.late) },
            { key: 'absent', header: 'Kelmadi', align: 'right', render: (r) => formatNumber(r.absent) },
          ],
        }}
      >
        <ColumnChart
          data={attendance}
          xKey="period"
          series={[{ key: 'percent', label: 'davomat', color: CHART_COLORS.green }]}
          formatX={shortPeriod}
          formatLabel={longPeriod}
          formatTick={(v) => `${v}%`}
          formatValue={percent}
          yDomain={[0, 100]}
          extra={(r) => [
            { label: 'keldi', value: formatNumber(r.present) },
            { label: 'kechikdi', value: formatNumber(r.late) },
            { label: 'kelmadi', value: formatNumber(r.absent) },
          ]}
        />
      </ChartCard>

      <ChartCard
        title="Kurslar bo‘yicha o‘quvchilar"
        description="Hozir guruhlarda o‘qiyotganlar"
        loading={loading}
        actions={reportLink('courses')}
        empty={courses.length === 0}
        emptyText="Guruhlarga o‘quvchi qo‘shilgach, kurslar bo‘yicha taqsimot shu yerda ko‘rinadi."
        table={{
          rowKey: 'id',
          rows: courses,
          columns: [
            { key: 'name', header: 'Kurs', primary: true },
            { key: 'students', header: 'O‘quvchilar', align: 'right', render: (r) => formatNumber(r.students) },
          ],
        }}
        height={120}
      >
        <RankedBars data={topCourses(courses)} labelKey="name" valueKey="students" label="o‘quvchi" formatValue={(v) => formatNumber(v)} />
      </ChartCard>
    </>
  )
}
