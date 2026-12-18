import { Link } from 'react-router-dom'
import {
  Banknote, CalendarCheck, CalendarX, Clock, GraduationCap, HandCoins, Layers, Presentation, Receipt,
  Tag, UserCheck, UserMinus, UserPlus, UsersRound,
} from 'lucide-react'
import { Card, DataTable, EmptyState, Money, StatCard, StatusBadge } from '../../ui/index.js'
import { ChartCard } from '../charts/ChartCard.jsx'
import { ColumnChart, RankedBars, TrendChart } from '../charts/LazyCharts.jsx'
import { formatDate, formatPeriod } from '../../../utils/format.js'
import {
  CHART_COLORS as C, compactMoney, formatMoney, formatNumber, formatRate, longPeriod, shortPeriod,
} from '../../../utils/chartFormat.js'
import { ACTIVE_STATUS as STATUS, PAYMENT_METHOD } from '../../../utils/labels.js'

// One view per report (TZ §15). Each gets the report's JSON and a loading flag.

const money = (v) => formatMoney(v)
const count = (v) => formatNumber(v)
const right = { align: 'right' }
const studentLink = (id, name) => <Link className="dash-link" to={`/admin/students/${id}`}>{name}</Link>

function Stats({ children }) {
  return <section className="report-stats" aria-label="Asosiy ko‘rsatkichlar">{children}</section>
}

function TableCard({ title, description, columns, rows, rowKey = 'id', loading, emptyText }) {
  return (
    <Card title={title} description={description} padded={false}>
      <DataTable
        columns={columns}
        rows={rows ?? []}
        rowKey={rowKey}
        loading={loading}
        caption={title}
        empty={<EmptyState compact title="Ma’lumot yo‘q" description={emptyText} />}
      />
    </Card>
  )
}

// ── Revenue ──────────────────────────────────────────────────────────────────

export function RevenueReport({ data, loading }) {
  const s = data?.summary
  const monthly = data?.granularity !== 'day'
  const unit = { day: 'Kun', month: 'Oy', year: 'Yil' }[data?.granularity ?? 'month']
  const series = [
    { key: 'total', label: 'Tushum', color: C.green },
    ...(monthly ? [{ key: 'billed', label: 'Hisoblangan', color: C.gold }] : []),
  ]
  const methodTotal = data?.byMethod.reduce((sum, m) => sum + m.total, 0) ?? 0
  return (
    <>
      <Stats>
        <StatCard loading={loading} icon={Banknote} tone="gold" label="Tushum" value={<Money value={s?.total} />} hint="davr ichida qabul qilingan" />
        <StatCard loading={loading} icon={Receipt} label="To‘lovlar soni" value={count(s?.count)} hint={s ? `o‘rtacha ${formatMoney(s.average)}` : undefined} />
        <StatCard loading={loading} icon={Layers} tone="walnut" label="Hisoblangan" value={<Money value={s?.billed} />} hint="shu oylar uchun oylik to‘lovlar" />
        <StatCard loading={loading} icon={Tag} label="Chegirmalar" value={<Money value={s?.discounts} />} hint="hisoblanganga kiritilmagan" />
      </Stats>
      <ChartCard
        title={{ day: 'Kunlik tushum', month: 'Oylik tushum', year: 'Yillik tushum' }[data?.granularity ?? 'month']}
        description={monthly ? 'Qabul qilingan to‘lovlar va shu davr uchun hisoblangan oylik to‘lovlar' : 'Har kuni qabul qilingan to‘lovlar'}
        legend={series.length > 1 ? series : undefined}
        loading={loading && !data}
        empty={data && !data.series.some((x) => x.total > 0 || x.billed > 0)}
        emptyText="Bu davrda to‘lov yoki hisoblangan summa yo‘q."
        height={280}
      >
        {data && (
          <ColumnChart
            data={data.series}
            xKey="period"
            series={series}
            height={280}
            formatX={shortPeriod}
            formatLabel={longPeriod}
            formatTick={compactMoney}
            formatValue={money}
            extra={(r) => [{ label: 'ta to‘lov', value: count(r.count) }]}
          />
        )}
      </ChartCard>
      <div className="report-split">
        <TableCard
          title="Davrlar bo‘yicha"
          loading={loading && !data}
          rows={data?.series}
          rowKey="period"
          columns={[
            { key: 'period', header: unit, primary: true, render: (r) => longPeriod(r.period) },
            { key: 'count', header: 'To‘lovlar', ...right, render: (r) => count(r.count) },
            { key: 'total', header: 'Tushum', ...right, render: (r) => money(r.total) },
            ...(monthly ? [{ key: 'billed', header: 'Hisoblangan', ...right, render: (r) => money(r.billed) }] : []),
          ]}
        />
        <TableCard
          title="To‘lov usullari"
          loading={loading && !data}
          rows={data?.byMethod}
          rowKey="method"
          emptyText="Bu davrda to‘lov yo‘q."
          columns={[
            { key: 'method', header: 'Usul', primary: true, render: (r) => PAYMENT_METHOD[r.method] ?? r.method },
            { key: 'count', header: 'Soni', ...right, render: (r) => count(r.count) },
            { key: 'total', header: 'Summa', ...right, render: (r) => money(r.total) },
            { key: 'share', header: 'Ulushi', ...right, render: (r) => formatRate(methodTotal ? r.total / methodTotal : null) },
          ]}
        />
      </div>
    </>
  )
}

// ── Students ─────────────────────────────────────────────────────────────────

export function StudentsReport({ data, loading }) {
  const s = data?.summary
  const flow = [
    { key: 'joined', label: 'Yangi ro‘yxatdan o‘tgan', color: C.green },
    { key: 'left', label: 'Ketgan', color: C.gold },
  ]
  return (
    <>
      <Stats>
        <StatCard loading={loading} icon={GraduationCap} label="Jami o‘quvchilar" value={count(s?.total)} hint={s ? `${count(s.active)} faol, ${count(s.inactive)} nofaol` : undefined} />
        <StatCard loading={loading} icon={UserCheck} label="Guruhda o‘qiyapti" value={count(s?.studyingNow)} hint="hozir kamida bitta guruhda" />
        <StatCard loading={loading} icon={UserMinus} tone="walnut" label="Faol, lekin guruhsiz" value={count(s?.withoutGroup)} hint="guruhga qo‘shilmagan" />
        <StatCard loading={loading} icon={UserPlus} tone="gold" label="Davrda yangi" value={count(s?.newInRange)} hint="ro‘yxatdan o‘tganlar" />
      </Stats>
      <div className="report-split report-split--even">
        <ChartCard
          title="Guruhlarda o‘qiganlar"
          description="Har oyda kamida bir kun guruhda bo‘lgan o‘quvchilar"
          loading={loading && !data}
          empty={data && !data.series.some((x) => x.studying > 0)}
          emptyText="Bu davrda guruhlarda o‘quvchi bo‘lmagan."
        >
          {data && (
            <TrendChart
              data={data.series}
              xKey="period"
              series={[{ key: 'studying', label: 'o‘quvchi', color: C.green }]}
              formatX={shortPeriod}
              formatLabel={longPeriod}
              formatValue={count}
            />
          )}
        </ChartCard>
        <ChartCard
          title="Kelganlar va ketganlar"
          description="Ro‘yxatdan o‘tganlar va oxirgi guruhidan chiqqanlar"
          legend={flow}
          loading={loading && !data}
          empty={data && !data.series.some((x) => x.joined > 0 || x.left > 0)}
          emptyText="Bu davrda yangi kelgan yoki ketgan o‘quvchi yo‘q."
        >
          {data && <ColumnChart data={data.series} xKey="period" series={flow} formatX={shortPeriod} formatLabel={longPeriod} formatValue={count} />}
        </ChartCard>
      </div>
      <div className="report-split">
        <TableCard
          title="Oylar bo‘yicha"
          loading={loading && !data}
          rows={data?.series}
          rowKey="period"
          columns={[
            { key: 'period', header: 'Oy', primary: true, render: (r) => formatPeriod(r.period) },
            { key: 'studying', header: 'O‘qiganlar', ...right, render: (r) => count(r.studying) },
            { key: 'joined', header: 'Yangi', ...right, render: (r) => count(r.joined) },
            { key: 'left', header: 'Ketganlar', ...right, render: (r) => count(r.left) },
          ]}
        />
        <TableCard
          title="Kurslar bo‘yicha"
          description="Hozir guruhlarda o‘qiyotganlar"
          loading={loading && !data}
          rows={data?.byCourse}
          emptyText="Guruhlarda o‘quvchi yo‘q."
          columns={[
            { key: 'name', header: 'Kurs', primary: true },
            { key: 'students', header: 'O‘quvchilar', ...right, render: (r) => count(r.students) },
          ]}
        />
      </div>
    </>
  )
}

// ── Attendance ───────────────────────────────────────────────────────────────

export function AttendanceReport({ data, loading }) {
  const s = data?.summary
  const marks = [
    { key: 'present', label: 'Keldi', color: C.green },
    { key: 'late', label: 'Kechikdi', color: C.gold },
    { key: 'absent', label: 'Kelmadi', color: C.red },
  ]
  return (
    <>
      <Stats>
        <StatCard loading={loading} icon={CalendarCheck} label="Davomat" value={formatRate(s?.rate)} hint="kelganlar ulushi (kechikkanlar ham)" />
        <StatCard loading={loading} icon={Presentation} label="O‘tilgan darslar" value={count(s?.lessons)} hint="davomat belgilangan darslar" />
        <StatCard loading={loading} icon={Clock} tone="gold" label="Kechikishlar" value={count(s?.late)} hint={s ? `${count(s.marks)} ta belgidan` : undefined} />
        <StatCard loading={loading} icon={CalendarX} tone="walnut" label="Kelmaganlar" value={count(s?.absent)} hint={s ? `${count(s.marks)} ta belgidan` : undefined} />
      </Stats>
      <ChartCard
        title="Oylar bo‘yicha davomat"
        description="Har oydagi davomat belgilari"
        legend={marks}
        loading={loading && !data}
        empty={data && !data.series.some((x) => x.marks > 0)}
        emptyText="Bu davrda davomat belgilanmagan."
        height={260}
      >
        {data && (
          <ColumnChart
            data={data.series}
            xKey="period"
            series={marks}
            stacked
            height={260}
            formatX={shortPeriod}
            formatLabel={longPeriod}
            formatValue={count}
            extra={(r) => [{ label: 'davomat', value: formatRate(r.rate) }]}
          />
        )}
      </ChartCard>
      <TableCard
        title="Guruhlar bo‘yicha"
        loading={loading && !data}
        rows={data?.groups}
        emptyText="Bu davrda davomat belgilanmagan."
        columns={[
          { key: 'name', header: 'Guruh', primary: true, render: (r) => <Link className="dash-link" to={`/admin/groups/${r.id}`}>{r.name}</Link> },
          { key: 'courseName', header: 'Kurs' },
          { key: 'teacherName', header: 'O‘qituvchi', render: (r) => r.teacherName ?? '—' },
          { key: 'lessons', header: 'Darslar', ...right, render: (r) => count(r.lessons) },
          { key: 'present', header: 'Keldi', ...right, render: (r) => count(r.present) },
          { key: 'late', header: 'Kechikdi', ...right, render: (r) => count(r.late) },
          { key: 'absent', header: 'Kelmadi', ...right, render: (r) => count(r.absent) },
          { key: 'rate', header: 'Davomat', ...right, render: (r) => <strong>{formatRate(r.rate)}</strong> },
        ]}
      />
      <TableCard
        title="Davomati past o‘quvchilar"
        description="Kamida 3 ta darsdan 30% dan ko‘pini qoldirganlar"
        loading={loading && !data}
        rows={data?.lowAttendance}
        emptyText="Davomati past o‘quvchi yo‘q."
        columns={[
          { key: 'fullName', header: 'O‘quvchi', primary: true, render: (r) => studentLink(r.id, r.fullName) },
          { key: 'phone', header: 'Telefon' },
          { key: 'marks', header: 'Belgilar', ...right, render: (r) => count(r.marks) },
          { key: 'absent', header: 'Kelmadi', ...right, render: (r) => count(r.absent) },
          { key: 'rate', header: 'Davomat', ...right, render: (r) => <strong className="text-danger">{formatRate(r.rate)}</strong> },
        ]}
      />
    </>
  )
}

// ── Debt ─────────────────────────────────────────────────────────────────────

export function DebtReport({ data, loading }) {
  const s = data?.summary
  return (
    <>
      <Stats>
        <StatCard loading={loading} icon={HandCoins} tone="walnut" label="Jami qarzdorlik" value={<Money value={s?.total} />} hint={data ? `${formatDate(data.date)} holatiga` : undefined} />
        <StatCard loading={loading} icon={UsersRound} label="Qarzdorlar" value={count(s?.debtors)} hint="nafar o‘quvchi" />
        <StatCard loading={loading} icon={Banknote} tone="gold" label="O‘rtacha qarz" value={<Money value={s?.average} />} hint="bir qarzdorga" />
      </Stats>
      <TableCard
        title="Qarzdorlar ro‘yxati"
        description="Eng katta qarzdan boshlab. To‘lovlar eng eski oydan boshlab yopiladi."
        loading={loading && !data}
        rows={data?.items}
        emptyText="Qarzdor o‘quvchi yo‘q."
        columns={[
          { key: 'fullName', header: 'O‘quvchi', primary: true, render: (r) => studentLink(r.id, r.fullName) },
          { key: 'phone', header: 'Telefon' },
          { key: 'groups', header: 'Guruhlar', render: (r) => r.groups || '—' },
          { key: 'monthly', header: 'Oylik to‘lov', ...right, render: (r) => (r.monthly ? money(r.monthly) : '—') },
          { key: 'balance', header: 'Qarz', ...right, render: (r) => <strong className="text-danger">{money(r.balance)}</strong> },
          { key: 'oldestUnpaid', header: 'Qaysi oydan', render: (r) => formatPeriod(r.oldestUnpaid) },
          { key: 'lastPaidDate', header: 'Oxirgi to‘lov', render: (r) => (r.lastPaidDate ? formatDate(r.lastPaidDate) : 'to‘lamagan') },
        ]}
      />
    </>
  )
}

// ── Courses ──────────────────────────────────────────────────────────────────

export function CoursesReport({ data, loading }) {
  const s = data?.summary
  const ranked = (data?.items ?? []).filter((c) => c.students > 0)
  return (
    <>
      <Stats>
        <StatCard loading={loading} icon={Layers} label="Faol kurslar" value={count(s?.courses)} />
        <StatCard loading={loading} icon={GraduationCap} label="O‘quvchilar" value={count(s?.students)} hint="hozir guruhlarda" />
        <StatCard loading={loading} icon={Banknote} tone="gold" label="Hisoblangan" value={<Money value={s?.billed} />} hint="davr oylari uchun" />
        <StatCard loading={loading} icon={Tag} tone="walnut" label="Chegirmalar" value={<Money value={s?.discounts} />} />
      </Stats>
      <ChartCard
        title="Kurslar bo‘yicha o‘quvchilar"
        description="Hozir guruhlarda o‘qiyotganlar"
        loading={loading && !data}
        empty={data && ranked.length === 0}
        emptyText="Guruhlarda o‘quvchi yo‘q."
        height={120}
      >
        {data && <RankedBars data={ranked} labelKey="name" valueKey="students" label="o‘quvchi" formatValue={count} />}
      </ChartCard>
      <TableCard
        title="Kurslar"
        loading={loading && !data}
        rows={data?.items}
        emptyText="Kurs qo‘shilmagan."
        columns={[
          { key: 'name', header: 'Kurs', primary: true },
          { key: 'status', header: 'Holat', render: (r) => <StatusBadge map={STATUS} value={r.status} /> },
          { key: 'monthlyPrice', header: 'Oylik narx', ...right, render: (r) => money(r.monthlyPrice) },
          { key: 'groups', header: 'Guruhlar', ...right, render: (r) => count(r.groups) },
          { key: 'students', header: 'O‘quvchilar', ...right, render: (r) => count(r.students) },
          { key: 'joined', header: 'Qo‘shilgan', ...right, render: (r) => count(r.joined) },
          { key: 'left', header: 'Chiqqan', ...right, render: (r) => count(r.left) },
          { key: 'billed', header: 'Hisoblangan', ...right, render: (r) => money(r.billed) },
        ]}
      />
    </>
  )
}

// ── Teachers ─────────────────────────────────────────────────────────────────

export function TeachersReport({ data, loading }) {
  const s = data?.summary
  const ranked = (data?.items ?? []).filter((t) => t.lessons > 0)
  return (
    <>
      <Stats>
        <StatCard loading={loading} icon={Presentation} label="Faol o‘qituvchilar" value={count(s?.teachers)} />
        <StatCard loading={loading} icon={CalendarCheck} tone="gold" label="O‘tilgan darslar" value={count(s?.lessons)} hint="davomat belgilangan" />
        <StatCard loading={loading} icon={GraduationCap} label="O‘quvchilar" value={count(s?.students)} hint="faol guruhlarida" />
      </Stats>
      <ChartCard
        title="O‘tilgan darslar"
        description="Davomat belgilangan darslar soni (guruhning hozirgi o‘qituvchisi bo‘yicha)"
        loading={loading && !data}
        empty={data && ranked.length === 0}
        emptyText="Bu davrda davomat belgilangan dars yo‘q."
        height={120}
      >
        {data && <RankedBars data={ranked} labelKey="fullName" valueKey="lessons" label="dars" formatValue={count} />}
      </ChartCard>
      <TableCard
        title="O‘qituvchilar"
        loading={loading && !data}
        rows={data?.items}
        emptyText="O‘qituvchi qo‘shilmagan."
        columns={[
          { key: 'fullName', header: 'O‘qituvchi', primary: true, render: (r) => <Link className="dash-link" to={`/admin/teachers/${r.id}`}>{r.fullName}</Link> },
          { key: 'specialization', header: 'Mutaxassislik', render: (r) => r.specialization || '—' },
          { key: 'status', header: 'Holat', render: (r) => <StatusBadge map={STATUS} value={r.status} /> },
          { key: 'groups', header: 'Guruhlar', ...right, render: (r) => count(r.groups) },
          { key: 'students', header: 'O‘quvchilar', ...right, render: (r) => count(r.students) },
          { key: 'lessons', header: 'Darslar', ...right, render: (r) => count(r.lessons) },
          { key: 'rate', header: 'Davomat', ...right, render: (r) => formatRate(r.rate) },
          { key: 'billed', header: 'Hisoblangan', ...right, render: (r) => money(r.billed) },
        ]}
      />
    </>
  )
}
