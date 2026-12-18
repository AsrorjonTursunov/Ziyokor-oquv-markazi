import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAdmin, createTestContext, loginAgent } from './helpers.js'

// Friday 2026-12-18, 10:00 in Tashkent.
const FRIDAY = () => new Date('2026-12-18T05:00:00Z')

let keyCounter = 0
const key = () => `report-payment-key-${String(++keyCounter).padStart(6, '0')}`

/** Collects a binary response body (PDF, XLSX) into a Buffer. */
const binary = (res, done) => {
  const chunks = []
  res.on('data', (c) => chunks.push(c))
  res.on('end', () => done(null, Buffer.concat(chunks)))
}

/**
 * Two courses and three students with history since October:
 *  Ali   IELTS-1 from 1 Oct, 500 000/month, paid Oct (cash) and Nov (card)
 *  Vali  IELTS-1 from 1 Nov, 10% discount (450 000), paid nothing
 *  Sami  MATH-1 from 1 Oct to 15 Nov, 300 000/month, paid everything on 1 Dec (transfer)
 * Attendance in IELTS-1: 30 Nov both present; 14/16/18 Dec Ali present/late/present, Vali absent.
 */
async function setup(t) {
  const ctx = createTestContext({ now: FRIDAY })
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const agent = await loginAgent(ctx)

  const { body: teacher } = await agent.post('/api/admin/teachers').send({ fullName: 'Malika Yusupova', specialization: 'IELTS' }).expect(201)
  const { body: english } = await agent.post('/api/admin/courses').send({ name: 'Ingliz tili', monthlyPrice: 500000 }).expect(201)
  const { body: math } = await agent.post('/api/admin/courses').send({ name: 'Matematika', monthlyPrice: 300000 }).expect(201)
  const { body: ielts } = await agent
    .post('/api/admin/groups')
    .send({ name: 'IELTS-1', courseId: english.id, teacherId: teacher.id, lessonDays: [1, 3, 5], startTime: '14:00', endTime: '15:30' })
    .expect(201)
  const { body: mathGroup } = await agent
    .post('/api/admin/groups')
    .send({ name: 'MATH-1', courseId: math.id, lessonDays: [2, 4], startTime: '10:00', endTime: '11:30' })
    .expect(201)

  const student = async (fullName, phone, joinedDate, enrollment) => {
    const { body } = await agent
      .post('/api/admin/students')
      .send({ fullName, phone, enrolledDate: joinedDate, enrollment: { joinedDate, ...enrollment } })
      .expect(201)
    return body
  }
  const ali = await student('Ali Valiyev', '+998901110001', '2026-10-01', { groupId: ielts.id, monthlyFee: 500000 })
  const vali = await student('Vali Karimov', '+998901110002', '2026-11-01', { groupId: ielts.id, monthlyFee: 500000, discountType: 'percent', discountValue: 10 })
  const sami = await student('Sami Rahimov', '+998901110003', '2026-10-01', { groupId: mathGroup.id, monthlyFee: 300000 })
  await agent.post(`/api/admin/enrollments/${sami.enrollments[0].id}/leave`).send({ leftDate: '2026-11-15' }).expect(200)

  const pay = (studentId, amount, paidDate, method) =>
    agent.post('/api/admin/payments').send({ studentId, amount, paidDate, method, idempotencyKey: key() }).expect(201)
  await pay(ali.id, 500000, '2026-10-05', 'cash')
  await pay(ali.id, 500000, '2026-11-07', 'card')
  const samiCharged = ctx.db.prepare("SELECT SUM(amount) FROM charges WHERE student_id = ? AND status = 'active'").pluck().get(sami.id)
  await pay(sami.id, samiCharged, '2026-12-01', 'transfer')

  const mark = (date, records) => agent.put('/api/admin/attendance/sheet').send({ groupId: ielts.id, date, records }).expect(200)
  await mark('2026-11-30', [{ studentId: ali.id, status: 'present' }, { studentId: vali.id, status: 'present' }])
  await mark('2026-12-14', [{ studentId: ali.id, status: 'present' }, { studentId: vali.id, status: 'absent' }])
  await mark('2026-12-16', [{ studentId: ali.id, status: 'late' }, { studentId: vali.id, status: 'absent' }])
  await mark('2026-12-18', [{ studentId: ali.id, status: 'present' }, { studentId: vali.id, status: 'absent' }])

  return { ctx, agent, teacher, english, math, ielts, ali, vali, sami, samiCharged }
}

test('report endpoints require a logged-in admin and a known report', async (t) => {
  const { ctx, agent } = await setup(t)
  const anonymous = ctx.agent()
  await anonymous.get('/api/admin/reports/revenue').expect(401)
  await anonymous.get('/api/admin/reports/revenue/export?format=pdf').expect(401)
  await agent.get('/api/admin/reports/salaries').expect(400)
  await agent.get('/api/admin/reports/revenue/export?format=docx').expect(400)
})

test('revenue: monthly, daily and yearly totals, billed amounts, methods and range checks', async (t) => {
  const { agent, samiCharged } = await setup(t)

  const { body: monthly } = await agent.get('/api/admin/reports/revenue').expect(200)
  assert.equal(monthly.granularity, 'month')
  assert.equal(monthly.from, '2026-01-01')
  assert.equal(monthly.to, '2026-12-31')
  assert.equal(monthly.series.length, 12, 'every month of the last year, empty ones included')
  const month = (p) => monthly.series.find((x) => x.period === p)
  assert.deepEqual([month('2026-10').total, month('2026-11').total, month('2026-12').total], [500000, 500000, samiCharged])
  assert.equal(month('2026-01').total, 0)
  assert.equal(month('2026-12').billed, 500000 + 450000, 'December charges: Ali full, Vali with 10% discount')
  assert.equal(monthly.summary.total, 1000000 + samiCharged)
  assert.equal(monthly.summary.count, 3)
  assert.equal(monthly.summary.discounts, 100000, 'Vali: 50 000 in November and December')
  assert.deepEqual(monthly.byMethod.map((m) => m.method).sort(), ['card', 'cash', 'transfer'])

  const { body: daily } = await agent.get('/api/admin/reports/revenue?granularity=day').expect(200)
  assert.equal(daily.series.length, 31, 'this month, day by day')
  assert.equal(daily.series.find((x) => x.period === '2026-12-01').total, samiCharged)
  assert.equal(daily.series[0].billed, undefined, 'charges are monthly, so days have no billed amount')

  const { body: yearly } = await agent.get('/api/admin/reports/revenue?granularity=year').expect(200)
  assert.deepEqual(yearly.series.map((x) => [x.period, x.total]), [['2026', 1000000 + samiCharged]])

  const { body: custom } = await agent.get('/api/admin/reports/revenue?from=2026-11-01&to=2026-11-30').expect(200)
  assert.deepEqual(custom.series.map((x) => x.period), ['2026-11'])
  assert.equal(custom.summary.total, 500000)

  const tooLong = await agent.get('/api/admin/reports/revenue?granularity=day&from=2026-01-01&to=2026-12-31').expect(400)
  assert.ok(tooLong.body.fields.from)
  assert.equal(tooLong.body.error, 'Sana oralig‘i juda katta: qisqaroq davr tanlang.')
  const reversed = await agent.get('/api/admin/reports/revenue?from=2026-12-01&to=2026-11-01').expect(400)
  assert.ok(reversed.body.fields.to)
  assert.equal(reversed.body.error, 'Tugash sanasi boshlanishdan oldin bo‘lmasin.')
  await agent.get('/api/admin/reports/revenue?from=2026-02-30').expect(400)
})

test('students: who studied each month, who joined and who left', async (t) => {
  const { agent } = await setup(t)
  const { body } = await agent.get('/api/admin/reports/students').expect(200)
  const month = (p) => body.series.find((x) => x.period === p)
  assert.deepEqual(month('2026-10'), { period: '2026-10', studying: 2, joined: 2, left: 0 })
  assert.deepEqual(month('2026-11'), { period: '2026-11', studying: 3, joined: 1, left: 1 })
  assert.deepEqual(month('2026-12'), { period: '2026-12', studying: 2, joined: 0, left: 0 })
  assert.deepEqual(body.summary, { total: 3, active: 3, inactive: 0, studyingNow: 2, withoutGroup: 1, newInRange: 3 })
  assert.deepEqual(body.byCourse.map((c) => [c.name, c.students]), [['Ingliz tili', 2]])
})

test('attendance: monthly rates, per group, and students who miss lessons', async (t) => {
  const { agent, ielts, vali } = await setup(t)
  const { body } = await agent.get('/api/admin/reports/attendance').expect(200)
  assert.equal(body.from, '2026-12-01')
  assert.deepEqual(body.summary, { lessons: 3, marks: 6, present: 2, late: 1, absent: 3, rate: 0.5 })
  assert.equal(body.groups.length, 1)
  assert.equal(body.groups[0].teacherName, 'Malika Yusupova')
  assert.deepEqual(body.lowAttendance.map((s) => [s.id, s.rate]), [[vali.id, 0]])

  const { body: autumn } = await agent.get(`/api/admin/reports/attendance?from=2026-11-01&to=2026-12-31&groupId=${ielts.id}`).expect(200)
  assert.deepEqual(autumn.series.map((x) => [x.period, x.rate]), [['2026-11', 1], ['2026-12', 0.5]])
  assert.equal(autumn.group.name, 'IELTS-1')
})

test('debt: debtors with their oldest unpaid month', async (t) => {
  const { agent, ali, vali } = await setup(t)
  const { body } = await agent.get('/api/admin/reports/debt').expect(200)
  assert.equal(body.date, '2026-12-18')
  assert.deepEqual(
    body.items.map((d) => [d.id, d.balance, d.oldestUnpaid, d.monthsOwed]),
    [[vali.id, 900000, '2026-11', 2], [ali.id, 500000, '2026-12', 1]],
  )
  assert.deepEqual(body.summary, { total: 1400000, debtors: 2, average: 700000 })
  assert.equal(body.items[0].groups, 'IELTS-1')
})

test('courses and teachers: students, billed amounts and lessons', async (t) => {
  const { agent } = await setup(t)
  const { body: courses } = await agent.get('/api/admin/reports/courses').expect(200)
  const english = courses.items.find((c) => c.name === 'Ingliz tili')
  assert.deepEqual(
    { students: english.students, groups: english.groups, billed: english.billed, discounts: english.discounts },
    { students: 2, groups: 1, billed: 950000, discounts: 50000 },
  )
  const { body: autumn } = await agent.get('/api/admin/reports/courses?from=2026-10-01&to=2026-12-31').expect(200)
  const math = autumn.items.find((c) => c.name === 'Matematika')
  assert.deepEqual({ joined: math.joined, left: math.left, students: math.students }, { joined: 1, left: 1, students: 0 })

  const { body: teachers } = await agent.get('/api/admin/reports/teachers').expect(200)
  assert.deepEqual(
    teachers.items.map((x) => [x.fullName, x.groups, x.students, x.lessons, x.rate, x.billed]),
    [['Malika Yusupova', 1, 2, 3, 0.5, 950000]],
  )
})

test('dashboard summary includes the chart series', async (t) => {
  const { agent } = await setup(t)
  const { body } = await agent.get('/api/admin/dashboard/summary').expect(200)
  assert.equal(body.charts.revenue.length, 12)
  assert.equal(body.charts.students.length, 12)
  assert.equal(body.charts.attendance.length, 6)
  assert.deepEqual(body.charts.courses.map((c) => [c.name, c.students]), [['Ingliz tili', 2]])
})

test('exports: every report as PDF and Excel, with a safe file name', async (t) => {
  const { agent } = await setup(t)
  for (const report of ['revenue', 'students', 'attendance', 'debt', 'courses', 'teachers']) {
    for (const format of ['pdf', 'xlsx']) {
      const res = await agent.get(`/api/admin/reports/${report}/export?format=${format}`).buffer(true).parse(binary).expect(200)
      const magic = res.body.subarray(0, 4).toString('latin1')
      assert.equal(magic, format === 'pdf' ? '%PDF' : 'PK\u0003\u0004', `${report}.${format} has the right file signature`)
      assert.match(res.headers['content-disposition'], /^attachment; filename="ziyokor-[a-z-]+-[0-9_-]+\.(pdf|xlsx)"$/)
      assert.equal(res.headers['cache-control'], 'no-store')
    }
  }

  const pdf = await agent.get('/api/admin/reports/revenue/export?format=pdf&granularity=day').buffer(true).parse(binary).expect(200)
  assert.equal(pdf.headers['content-type'], 'application/pdf')
  assert.match(pdf.headers['content-disposition'], /ziyokor-kunlik-tushum-2026-12-01_2026-12-31\.pdf/)
  const short = await agent.get('/api/admin/reports/revenue/export?format=pdf').buffer(true).parse(binary).expect(200)
  const pages = short.body.toString('latin1').match(/\/Type \/Page[^s]/g) ?? []
  assert.equal(pages.length, 1, 'twelve months fit on one page: the footer must not start extra pages')

  // One sheet per section: revenue has "Tushum" and "To‘lov usullari".
  const xlsx = await agent.get('/api/admin/reports/revenue/export?format=xlsx').buffer(true).parse(binary).expect(200)
  const names = xlsx.body.toString('latin1')
  assert.ok(names.includes('xl/worksheets/sheet1.xml') && names.includes('xl/worksheets/sheet2.xml'))

  // Filters are validated for exports too.
  await agent.get('/api/admin/reports/revenue/export?format=pdf&from=2026-12-10&to=2026-12-01').expect(400)
})
