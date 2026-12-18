import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAdmin, createTestContext, loginAgent } from './helpers.js'
import { createClock, periodBounds } from '../utils/clock.js'

// Monday 2026-12-14, 10:00 in Tashkent.
const MONDAY = () => new Date('2026-12-14T05:00:00Z')

async function setup(t, options) {
  const ctx = createTestContext(options)
  t.after(() => ctx.close())
  await createAdmin(ctx)
  return { ctx, agent: await loginAgent(ctx) }
}

test('dashboard on an empty database shows real zeros, not sample data', async (t) => {
  const { agent } = await setup(t, { now: MONDAY })
  const { body } = await agent.get('/api/admin/dashboard/summary').expect(200)
  assert.equal(body.date, '2026-12-14')
  assert.equal(body.period, '2026-12')
  assert.deepEqual(body.stats, {
    totalStudents: 0, activeStudents: 0, teachers: 0, groups: 0,
    monthlyRevenue: 0, totalDebt: 0, debtors: 0, newApplications: 0,
  })
  for (const list of ['todayLessons', 'recentPayments', 'recentApplications', 'debtors', 'notifications']) {
    assert.deepEqual(body[list], [], list)
  }
})

test('dashboard figures are computed from the database, including partial payments', async (t) => {
  const { ctx, agent } = await setup(t, { now: MONDAY })
  ctx.db.exec(`
    INSERT INTO courses (id, name, monthly_price) VALUES (1, 'Ingliz tili', 500000);
    INSERT INTO teachers (id, full_name) VALUES (1, 'Test O‘qituvchi');
    INSERT INTO groups (id, name, course_id, teacher_id, lesson_days, start_time, end_time) VALUES
      (1, 'Dush-Chor-Juma', 1, 1, '1,3,5', '14:00', '15:30'),
      (2, 'Sesh-Pay', 1, 1, '2,4', '16:00', '17:30');
    INSERT INTO students (id, full_name, phone, enrolled_date, status) VALUES
      (1, 'Ali Valiyev', '+998901112233', '2026-12-01', 'active'),
      (2, 'Vali Aliyev', '+998901112234', '2026-12-01', 'active'),
      (3, 'Sobiq O‘quvchi', '+998901112235', '2026-01-01', 'inactive');
    INSERT INTO group_students (group_id, student_id, joined_date, monthly_fee) VALUES (1, 1, '2026-12-01', 500000), (1, 2, '2026-12-01', 500000);
    INSERT INTO charges (student_id, course_id, period, base_amount, amount) VALUES
      (1, 1, '2026-12', 500000, 500000),
      (2, 1, '2026-12', 500000, 500000);
    INSERT INTO payments (student_id, amount, paid_date, method, idempotency_key) VALUES
      (1, 500000, '2026-12-03', 'cash', 'k-000000000000000001'),
      (2, 200000, '2026-12-10', 'card', 'k-000000000000000002'),
      (2, 900000, '2026-11-10', 'card', 'k-000000000000000003');
    INSERT INTO payments (student_id, amount, paid_date, method, idempotency_key, status, cancelled_at) VALUES
      (1, 700000, '2026-12-11', 'cash', 'k-000000000000000004', 'cancelled', CURRENT_TIMESTAMP);
  `)
  const { body } = await agent.get('/api/admin/dashboard/summary').expect(200)
  assert.equal(body.stats.totalStudents, 3)
  assert.equal(body.stats.activeStudents, 2)
  assert.equal(body.stats.teachers, 1)
  assert.equal(body.stats.groups, 2)
  // December only, cancelled payment excluded.
  assert.equal(body.stats.monthlyRevenue, 700000)
  // Student 2 owes nothing overall: 500 000 charged, 1 100 000 paid (a prepayment).
  assert.equal(body.stats.totalDebt, 0)
  assert.equal(body.recentPayments.length, 3)
  // Monday: only the Mon/Wed/Fri group has a lesson.
  assert.deepEqual(body.todayLessons.map((g) => [g.name, g.studentCount, g.teacherName]), [['Dush-Chor-Juma', 2, 'Test O‘qituvchi']])

  // Partial payment leaves a debt.
  ctx.db.exec("INSERT INTO charges (student_id, course_id, period, base_amount, amount) VALUES (2, 1, '2027-01', 500000, 500000), (2, 1, '2027-02', 500000, 500000)")
  const after = (await agent.get('/api/admin/dashboard/summary')).body
  assert.equal(after.stats.totalDebt, 400000)
  assert.equal(after.stats.debtors, 1)
  assert.deepEqual(after.debtors.map((d) => [d.fullName, d.debt]), [['Vali Aliyev', 400000]])
})

test('global search finds records by name and by phone digits, treating % literally', async (t) => {
  const { ctx, agent } = await setup(t)
  ctx.db.exec(`
    INSERT INTO students (full_name, phone, enrolled_date) VALUES ('Ali Valiyev', '+998901112233', '2026-12-01');
    INSERT INTO applications (name, phone, course_name) VALUES ('Aziza Karimova', '+998935556677', 'Ingliz tili');
  `)
  const byName = (await agent.get('/api/admin/search').query({ q: 'vali' }).expect(200)).body.results
  assert.deepEqual(byName.map((r) => [r.type, r.title]), [['student', 'Ali Valiyev']])
  const byPhone = (await agent.get('/api/admin/search').query({ q: '93 555' }).expect(200)).body.results
  assert.deepEqual(byPhone.map((r) => [r.type, r.title, r.link]), [['application', 'Aziza Karimova', `/admin/applications?id=1`]])
  assert.deepEqual((await agent.get('/api/admin/search').query({ q: '%%' }).expect(200)).body.results, [])
  await agent.get('/api/admin/search').query({ q: 'a' }).expect(400)
})

test('notifications: list, unread count, mark one and all as read', async (t) => {
  const { ctx, agent } = await setup(t)
  for (const phone of ['+998901110001', '+998901110002']) {
    await agent.post('/api/applications').send({ name: 'Ariza Beruvchi', phone, course: 'Ingliz tili' }).expect(201)
  }
  assert.equal((await agent.get('/api/admin/notifications/unread-count')).body.unread, 2)
  const list = (await agent.get('/api/admin/notifications').query({ limit: 10 })).body
  assert.equal(list.items.length, 2)
  assert.equal(list.items[0].type, 'application')
  assert.match(list.items[0].link, /^\/admin\/applications\?id=\d+$/)

  const one = await agent.patch(`/api/admin/notifications/${list.items[0].id}`).send({ isRead: true }).expect(200)
  assert.equal(one.body.notification.isRead, true)
  assert.equal(one.body.unread, 1)
  await agent.patch('/api/admin/notifications/9999').send({ isRead: true }).expect(404)
  await agent.patch('/api/admin/notifications/abc').send({ isRead: true }).expect(400)
  await agent.post('/api/admin/notifications/read-all').expect(200)
  assert.equal((await agent.get('/api/admin/notifications').query({ unread: 'true' })).body.items.length, 0)
  // Automatic notifications are stored once per event.
  assert.equal(ctx.services.notifications.create({ type: 'system', title: 'x', dedupeKey: 'k1' }), true)
  assert.equal(ctx.services.notifications.create({ type: 'system', title: 'x', dedupeKey: 'k1' }), false)
})

test('business dates follow Tashkent time, not UTC', () => {
  // 2026-12-31 20:30 UTC is already 2027-01-01 01:30 in Tashkent.
  const clock = createClock('Asia/Tashkent', () => new Date('2026-12-31T20:30:00Z'))
  assert.equal(clock.today(), '2027-01-01')
  assert.equal(clock.currentPeriod(), '2027-01')
  assert.equal(clock.isoWeekday(), 5) // Friday
  assert.deepEqual(periodBounds('2028-02'), { from: '2028-02-01', to: '2028-02-29' })
})
