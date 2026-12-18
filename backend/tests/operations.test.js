import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAdmin, createTestContext, loginAgent } from './helpers.js'

// Friday 2026-12-18, 10:00 in Tashkent.
const FRIDAY = () => new Date('2026-12-18T05:00:00Z')

async function setup(t) {
  const ctx = createTestContext({ now: FRIDAY })
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const agent = await loginAgent(ctx)
  return { ctx, agent }
}

/** A course, a Mon/Wed/Fri group and students enrolled in it. */
async function seedGroup(agent, students = [['Ali Valiyev', '+998901112233', '2026-12-01']]) {
  const { body: course } = await agent.post('/api/admin/courses').send({ name: 'Ingliz tili', monthlyPrice: 500000 }).expect(201)
  const { body: group } = await agent
    .post('/api/admin/groups')
    .send({ name: 'IELTS-1', courseId: course.id, lessonDays: [1, 3, 5], startTime: '14:00', endTime: '15:30' })
    .expect(201)
  const ids = []
  for (const [fullName, phone, joinedDate] of students) {
    const { body } = await agent
      .post('/api/admin/students')
      .send({ fullName, phone, enrolledDate: joinedDate, enrollment: { groupId: group.id, joinedDate, monthlyFee: 500000 } })
      .expect(201)
    ids.push(body.id)
  }
  return { course, group, ids }
}

let keyCounter = 0
const key = () => `test-payment-key-${String(++keyCounter).padStart(6, '0')}`

test('phase 4 endpoints require a logged-in admin', async (t) => {
  const { ctx } = await setup(t)
  const anonymous = ctx.agent()
  for (const [method, url] of [
    ['get', '/api/admin/applications'], ['put', '/api/admin/applications/1'], ['get', '/api/admin/attendance/sheet?groupId=1&date=2026-12-18'],
    ['put', '/api/admin/attendance/sheet'], ['get', '/api/admin/payments'], ['post', '/api/admin/payments'],
    ['get', '/api/admin/payments/debtors'], ['post', '/api/admin/payments/1/cancel'],
  ]) {
    await anonymous[method](url).send({}).expect(401)
  }
})

// ── Applications ─────────────────────────────────────────────────────────────

test('applications: status tabs, search, status change marks the notice read, delete', async (t) => {
  const { ctx, agent } = await setup(t)
  const site = ctx.agent()
  await site.post('/api/applications').send({ name: 'Aziza Karimova', phone: '+998901234567', course: 'Ingliz tili (CEFR)', note: 'Kechki vaqt' }).expect(201)
  await site.post('/api/applications').send({ name: 'Bobur Aliyev', phone: '+998907654321', course: 'Matematika' }).expect(201)

  const { body: list } = await agent.get('/api/admin/applications').expect(200)
  assert.equal(list.total, 2)
  assert.deepEqual(list.counts, { new: 2, review: 0, accepted: 0, rejected: 0 })
  const aziza = list.items.find((a) => a.name === 'Aziza Karimova')
  assert.equal(aziza.note, 'Kechki vaqt')

  const { body: byPhone } = await agent.get('/api/admin/applications?q=7654').expect(200)
  assert.deepEqual(byPhone.items.map((a) => a.name), ['Bobur Aliyev'])

  const bad = await agent.put(`/api/admin/applications/${aziza.id}`).send({ status: 'done' }).expect(400)
  assert.ok(bad.body.fields.status)
  const { body: reviewed } = await agent.put(`/api/admin/applications/${aziza.id}`).send({ status: 'review', adminNote: 'Qo‘ng‘iroq qilindi' }).expect(200)
  assert.equal(reviewed.status, 'review')
  assert.equal(reviewed.adminNote, 'Qo‘ng‘iroq qilindi')
  assert.equal(ctx.db.prepare(`SELECT is_read FROM notifications WHERE dedupe_key = 'application:${aziza.id}'`).pluck().get(), 1)

  const { body: tab } = await agent.get('/api/admin/applications?status=review').expect(200)
  assert.deepEqual(tab.items.map((a) => a.id), [aziza.id])
  assert.equal(tab.counts.review, 1)

  await agent.delete(`/api/admin/applications/${aziza.id}`).expect(200)
  await agent.get(`/api/admin/applications/${aziza.id}`).expect(404)
})

// ── Attendance ───────────────────────────────────────────────────────────────

test('attendance: members on the day, one mark per student and day, history and monthly report', async (t) => {
  const { ctx, agent } = await setup(t)
  const { group, ids } = await seedGroup(agent, [
    ['Ali Valiyev', '+998901112233', '2026-12-01'],
    ['Vali Aliyev', '+998901112234', '2026-12-01'],
    ['Yangi O‘quvchi', '+998901112235', '2026-12-16'],
  ])
  const [ali, vali, yangi] = ids

  // On 14 December the third student had not joined yet.
  const { body: monday } = await agent.get(`/api/admin/attendance/sheet?groupId=${group.id}&date=2026-12-14`).expect(200)
  assert.deepEqual(monday.students.map((s) => s.id), [ali, vali])
  assert.equal(monday.isLessonDay, true)
  assert.equal(monday.saved, false)
  const tuesday = await agent.get(`/api/admin/attendance/sheet?groupId=${group.id}&date=2026-12-15`).expect(200)
  assert.equal(tuesday.body.isLessonDay, false)

  const save = (date, records) => agent.put('/api/admin/attendance/sheet').send({ groupId: group.id, date, records })
  await save('2026-12-14', [{ studentId: ali, status: 'present' }, { studentId: vali, status: 'absent', note: 'Kasal' }]).expect(200)
  await save('2026-12-16', [{ studentId: ali, status: 'late' }, { studentId: vali, status: 'present' }, { studentId: yangi, status: 'present' }]).expect(200)

  // Saving the same day again corrects the marks instead of duplicating them.
  const { body: corrected } = await save('2026-12-14', [{ studentId: ali, status: 'present' }, { studentId: vali, status: 'late' }]).expect(200)
  assert.equal(corrected.saved, true)
  assert.deepEqual(corrected.students.map((s) => s.status), ['present', 'late'])
  assert.equal(ctx.db.prepare('SELECT COUNT(*) FROM attendance').pluck().get(), 5)

  // Rules
  assert.ok((await save('2026-12-21', [{ studentId: ali, status: 'present' }]).expect(400)).body.fields.date, 'future date')
  assert.ok((await save('2026-12-14', [{ studentId: yangi, status: 'present' }]).expect(400)).body.fields.records, 'not a member that day')
  assert.ok((await save('2026-12-14', [{ studentId: ali, status: 'present' }, { studentId: ali, status: 'absent' }]).expect(400)).body.fields.records)
  assert.ok((await save('2026-12-14', [{ studentId: ali, status: 'sick' }]).expect(400)).body.fields['records.0.status'])
  assert.ok((await save('2026-12-14', []).expect(400)).body.fields.records)

  const { body: history } = await agent.get(`/api/admin/attendance/history?groupId=${group.id}`).expect(200)
  assert.deepEqual(history.days.map((d) => [d.date, d.present, d.late, d.absent, d.rate]), [
    ['2026-12-16', 2, 1, 0, 100],
    ['2026-12-14', 1, 1, 0, 100],
  ])

  const { body: report } = await agent.get(`/api/admin/attendance/report?groupId=${group.id}&period=2026-12`).expect(200)
  assert.deepEqual(report.dates, ['2026-12-14', '2026-12-16'])
  const aliRow = report.students.find((s) => s.id === ali)
  assert.deepEqual(aliRow.days, ['present', 'late'])
  const yangiRow = report.students.find((s) => s.id === yangi)
  assert.deepEqual(yangiRow.days, [null, 'present'])
  assert.deepEqual(report.totals, { present: 3, late: 2, absent: 0, total: 5, rate: 100 })

  // Saved attendance shows in the student profile (TZ §22.8).
  const { body: profile } = await agent.get(`/api/admin/students/${vali}`).expect(200)
  assert.equal(profile.attendance.total, 2)
  assert.equal(profile.attendance.recent[0].status, 'present')

  // A day recorded by mistake can be removed.
  const { body: removed } = await agent.delete(`/api/admin/attendance/sheet?groupId=${group.id}&date=2026-12-16`).expect(200)
  assert.equal(removed.removed, 3)
  await agent.get('/api/admin/attendance/sheet?groupId=999&date=2026-12-14').expect(404)
})

// ── Payments ─────────────────────────────────────────────────────────────────

test('payments: partial payments reduce the debt; a repeated submit is recorded once', async (t) => {
  const { ctx, agent } = await setup(t)
  const { ids: [ali] } = await seedGroup(agent)

  const pay = (body) => agent.post('/api/admin/payments').send({ studentId: ali, paidDate: '2026-12-18', method: 'cash', ...body })
  const first = { amount: 200000, idempotencyKey: key() }
  const { body: created } = await pay(first).expect(201)
  assert.equal(created.duplicate, false)
  assert.equal(created.balance, 300000, 'partial payment: 500 000 − 200 000')
  assert.equal(created.payment.studentName, 'Ali Valiyev')

  // Double click / network retry with the same key: same payment, recorded once.
  const { body: again } = await pay(first).expect(200)
  assert.equal(again.duplicate, true)
  assert.equal(again.payment.id, created.payment.id)
  assert.equal(ctx.db.prepare('SELECT COUNT(*) FROM payments').pluck().get(), 1)
  // The same key reused for a different payment is refused.
  assert.equal((await pay({ ...first, amount: 250000 }).expect(409)).body.code, 'IDEMPOTENCY_MISMATCH')

  // Validation
  assert.ok((await pay({ amount: 0, idempotencyKey: key() }).expect(400)).body.fields.amount)
  assert.ok((await pay({ amount: 1000, paidDate: '2026-12-19', idempotencyKey: key() }).expect(400)).body.fields.paidDate)
  assert.ok((await pay({ amount: 1000, method: 'crypto', idempotencyKey: key() }).expect(400)).body.fields.method)
  assert.ok((await pay({ amount: 1000, idempotencyKey: 'short' }).expect(400)).body.fields.idempotencyKey)
  await agent.post('/api/admin/payments').send({ studentId: 999, amount: 1000, paidDate: '2026-12-18', method: 'cash', idempotencyKey: key() }).expect(404)

  // Paying the rest by card clears the debt; overpaying becomes a prepayment.
  const { body: rest } = await pay({ amount: 300000, method: 'card', idempotencyKey: key() }).expect(201)
  assert.equal(rest.balance, 0)
  const { body: profile } = await agent.get(`/api/admin/students/${ali}`).expect(200)
  assert.equal(profile.schedule[0].state, 'paid')
  assert.equal(profile.payments.length, 2)

  // Cancelling a payment restores the debt; it stays in the history.
  const { body: cancelled } = await agent.post(`/api/admin/payments/${rest.payment.id}/cancel`).send({ reason: 'Noto‘g‘ri summa kiritildi' }).expect(200)
  assert.equal(cancelled.payment.status, 'cancelled')
  assert.equal(cancelled.balance, 300000)
  assert.equal((await agent.post(`/api/admin/payments/${rest.payment.id}/cancel`).send({ reason: 'Yana bir bor' }).expect(409)).body.code, 'ALREADY_CANCELLED')
  assert.ok((await agent.post(`/api/admin/payments/${created.payment.id}/cancel`).send({ reason: '' }).expect(400)).body.fields.reason)
  assert.equal(ctx.db.prepare('SELECT COUNT(*) FROM payments').pluck().get(), 2, 'never deleted')
})

test('payments: history filters, daily and monthly revenue, debtors, dashboard in step', async (t) => {
  const { agent } = await setup(t)
  const { ids: [ali, vali, sobir] } = await seedGroup(agent, [
    ['Ali Valiyev', '+998901112233', '2026-12-01'],
    ['Vali Aliyev', '+998901112234', '2026-12-01'],
    ['Sobir Karimov', '+998901112235', '2026-12-01'],
  ])
  const pay = (studentId, amount, paidDate, method) =>
    agent.post('/api/admin/payments').send({ studentId, amount, paidDate, method, idempotencyKey: key() }).expect(201)
  await pay(ali, 500000, '2026-12-18', 'cash')
  await pay(vali, 100000, '2026-12-18', 'click')
  await pay(vali, 150000, '2026-12-05', 'card')
  await pay(sobir, 400000, '2026-11-28', 'cash')

  const { body: all } = await agent.get('/api/admin/payments').expect(200)
  assert.equal(all.total, 4)
  assert.equal(all.totalAmount, 1150000)
  assert.equal(all.items[0].paidDate, '2026-12-18', 'newest first')

  const { body: december } = await agent.get('/api/admin/payments?from=2026-12-01&to=2026-12-31&method=cash').expect(200)
  assert.deepEqual(december.items.map((p) => [p.studentName, p.amount]), [['Ali Valiyev', 500000]])
  const { body: byName } = await agent.get(`/api/admin/payments?q=${encodeURIComponent('Vali')}`).expect(200)
  assert.equal(byName.total, 3, '"Vali" matches Ali Valiyev and Vali Aliyev')
  assert.ok((await agent.get('/api/admin/payments?from=2026-13-01').expect(400)).body.fields.from)

  const { body: summary } = await agent.get('/api/admin/payments/summary').expect(200)
  assert.deepEqual(summary.today, { amount: 600000, count: 2 })
  assert.deepEqual(summary.month, { amount: 750000, count: 3 })
  assert.deepEqual(summary.byMethod.map((m) => m.method), ['cash', 'card', 'click'])
  assert.deepEqual(summary.debt, { amount: 350000, debtors: 2 })

  const { body: debtors } = await agent.get('/api/admin/payments/debtors').expect(200)
  assert.deepEqual(debtors.items.map((d) => [d.fullName, d.balance]), [['Vali Aliyev', 250000], ['Sobir Karimov', 100000]])
  assert.equal(debtors.items[0].monthly, 500000)
  assert.equal(debtors.items[0].lastPaidDate, '2026-12-18')
  assert.equal(debtors.items[0].groups[0].name, 'IELTS-1')

  // The dashboard shows the same figures (TZ §22.5, §22.7).
  const { body: dash } = await agent.get('/api/admin/dashboard/summary').expect(200)
  assert.equal(dash.stats.monthlyRevenue, 750000)
  assert.equal(dash.stats.totalDebt, 350000)
  assert.equal(dash.stats.debtors, 2)
})
