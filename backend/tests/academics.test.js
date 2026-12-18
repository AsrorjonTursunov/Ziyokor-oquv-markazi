import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createAdmin, createTestContext, loginAgent } from './helpers.js'

// A clock the tests can move: 2026-12-18 10:00 in Tashkent.
function movableClock(iso = '2026-12-18T05:00:00Z') {
  let current = new Date(iso)
  return { now: () => current, set: (value) => (current = new Date(value)) }
}

async function setup(t, clock = movableClock()) {
  const ctx = createTestContext({ now: clock.now })
  t.after(() => ctx.close())
  await createAdmin(ctx)
  return { ctx, clock, agent: await loginAgent(ctx) }
}

const COURSE = { name: 'Ingliz tili (CEFR)', description: 'Listening, Reading, Writing va Speaking.', monthlyPrice: 500000, durationMonths: 9 }
const group = (overrides = {}) => ({
  name: 'IELTS-1',
  courseId: 1,
  teacherId: null,
  lessonDays: [1, 3, 5],
  startTime: '14:00',
  endTime: '15:30',
  room: '',
  capacity: null,
  startDate: null,
  status: 'active',
  ...overrides,
})
const student = (overrides = {}) => ({
  fullName: 'Ali Valiyev',
  phone: '+998901112233',
  enrolledDate: '2026-12-18',
  ...overrides,
})

const charges = (ctx, studentId) =>
  ctx.db.prepare('SELECT period, base_amount, discount_amount, amount, status FROM charges WHERE student_id = ? ORDER BY period').all(studentId)

// ── Authentication ───────────────────────────────────────────────────────────

test('every academic endpoint requires a logged-in admin', async (t) => {
  const { ctx } = await setup(t)
  const anonymous = ctx.agent()
  for (const [method, url] of [
    ['get', '/api/admin/courses'], ['post', '/api/admin/courses'], ['get', '/api/admin/teachers/1'],
    ['put', '/api/admin/groups/1'], ['post', '/api/admin/groups/1/students'], ['delete', '/api/admin/enrollments/1'],
    ['get', '/api/admin/students'], ['patch', '/api/admin/students/1/status'], ['get', '/api/admin/students/options'],
  ]) {
    await anonymous[method](url).send({}).expect(401)
  }
})

// ── Courses ──────────────────────────────────────────────────────────────────

test('courses: create, validate, list, update and delete rules', async (t) => {
  const { agent } = await setup(t)

  const created = await agent.post('/api/admin/courses').send(COURSE).expect(201)
  assert.equal(created.body.name, COURSE.name)
  assert.equal(created.body.monthlyPrice, 500000)
  assert.equal(created.body.status, 'active')
  assert.deepEqual(created.body.groups, [])

  const duplicate = await agent.post('/api/admin/courses').send({ ...COURSE, name: 'ingliz tili (cefr)' }).expect(409)
  assert.ok(duplicate.body.fields.name)

  const invalid = await agent.post('/api/admin/courses').send({ name: 'X', monthlyPrice: -5 }).expect(400)
  assert.ok(invalid.body.fields.name)
  assert.ok(invalid.body.fields.monthlyPrice)

  await agent.post('/api/admin/courses').send({ name: 'Matematika', monthlyPrice: 400000, status: 'inactive' }).expect(201)

  const all = await agent.get('/api/admin/courses').expect(200)
  assert.equal(all.body.total, 2)
  assert.equal(all.body.items[0].name, COURSE.name, 'active courses first')
  const filtered = await agent.get('/api/admin/courses?status=inactive&q=mat').expect(200)
  assert.deepEqual(filtered.body.items.map((c) => c.name), ['Matematika'])
  const page2 = await agent.get('/api/admin/courses?page=2&pageSize=5').expect(200)
  assert.deepEqual(page2.body.items, [])
  assert.equal(page2.body.page, 2)

  const options = await agent.get('/api/admin/courses/options').expect(200)
  assert.equal(options.body.items.length, 2)

  const updated = await agent.put(`/api/admin/courses/${created.body.id}`).send({ ...COURSE, monthlyPrice: 550000 }).expect(200)
  assert.equal(updated.body.monthlyPrice, 550000)

  await agent.post('/api/admin/groups').send(group({ courseId: created.body.id })).expect(201)
  const blocked = await agent.delete(`/api/admin/courses/${created.body.id}`).expect(409)
  assert.equal(blocked.body.code, 'IN_USE')

  const unused = all.body.items.find((c) => c.name === 'Matematika')
  await agent.delete(`/api/admin/courses/${unused.id}`).expect(200)
  await agent.get(`/api/admin/courses/${unused.id}`).expect(404)
  await agent.get('/api/admin/courses/abc').expect(400)
})

// ── Teachers ─────────────────────────────────────────────────────────────────

test('teachers: phone normalisation, profile with groups, delete keeps the groups', async (t) => {
  const { agent } = await setup(t)
  await agent.post('/api/admin/courses').send(COURSE).expect(201)

  const bad = await agent.post('/api/admin/teachers').send({ fullName: 'Sinov O‘qituvchi', phone: '12345' }).expect(400)
  assert.ok(bad.body.fields.phone)

  const { body: teacher } = await agent
    .post('/api/admin/teachers')
    .send({ fullName: 'Sinov O‘qituvchi', phone: '+998 90 123-45-67', specialization: 'IELTS', hiredDate: '2025-09-01' })
    .expect(201)
  assert.equal(teacher.phone, '+998901234567')
  assert.equal(teacher.isPublic, false, 'not shown on the website unless published')

  const { body: g } = await agent.post('/api/admin/groups').send(group({ teacherId: teacher.id })).expect(201)
  await agent.post('/api/admin/students').send(student({ enrollment: { groupId: g.id, joinedDate: '2026-12-18', monthlyFee: 500000 } })).expect(201)

  const profile = await agent.get(`/api/admin/teachers/${teacher.id}`).expect(200)
  assert.equal(profile.body.groupCount, 1)
  assert.equal(profile.body.studentCount, 1)
  assert.equal(profile.body.groups[0].courseName, COURSE.name)

  const found = await agent.get('/api/admin/teachers?q=90123').expect(200)
  assert.equal(found.body.total, 1, 'found by phone digits')

  const removed = await agent.delete(`/api/admin/teachers/${teacher.id}`).expect(200)
  assert.equal(removed.body.unassignedGroups, 1)
  const after = await agent.get(`/api/admin/groups/${g.id}`).expect(200)
  assert.equal(after.body.teacherId, null)
  assert.equal(after.body.members.length, 1, 'students stay in the group')
})

// ── Groups ───────────────────────────────────────────────────────────────────

test('groups: validation, timetable conflicts and course lock', async (t) => {
  const { agent } = await setup(t)
  await agent.post('/api/admin/courses').send(COURSE).expect(201)
  const { body: teacher } = await agent.post('/api/admin/teachers').send({ fullName: 'Sinov O‘qituvchi' }).expect(201)

  const wrongTime = await agent.post('/api/admin/groups').send(group({ startTime: '15:00', endTime: '14:00' })).expect(400)
  assert.ok(wrongTime.body.fields.endTime)
  const noDays = await agent.post('/api/admin/groups').send(group({ lessonDays: [] })).expect(400)
  assert.ok(noDays.body.fields.lessonDays)
  const noCourse = await agent.post('/api/admin/groups').send(group({ courseId: 99 })).expect(409)
  assert.ok(noCourse.body.fields.courseId)

  const { body: first } = await agent
    .post('/api/admin/groups')
    .send(group({ teacherId: teacher.id, room: '101-xona', lessonDays: [5, 1, 3, 3] }))
    .expect(201)
  assert.deepEqual(first.lessonDays, [1, 3, 5], 'sorted, without duplicates')
  assert.equal(first.coursePrice, 500000)

  const teacherBusy = await agent
    .post('/api/admin/groups')
    .send(group({ name: 'IELTS-2', teacherId: teacher.id, lessonDays: [3], startTime: '15:00', endTime: '16:00' }))
    .expect(409)
  assert.equal(teacherBusy.body.code, 'SCHEDULE_CONFLICT')
  assert.match(teacherBusy.body.fields.teacherId, /IELTS-1/)

  const roomBusy = await agent
    .post('/api/admin/groups')
    .send(group({ name: 'IELTS-2', room: '101-XONA', lessonDays: [1], startTime: '13:00', endTime: '14:30' }))
    .expect(409)
  assert.ok(roomBusy.body.fields.room)

  // Back-to-back lessons and other days are fine.
  await agent.post('/api/admin/groups').send(group({ name: 'IELTS-2', teacherId: teacher.id, room: '101-xona', startTime: '15:30', endTime: '17:00' })).expect(201)
  await agent.post('/api/admin/groups').send(group({ name: 'IELTS-3', teacherId: teacher.id, lessonDays: [2, 4] })).expect(201)

  const dupName = await agent.post('/api/admin/groups').send(group({ name: 'ielts-1' })).expect(409)
  assert.ok(dupName.body.fields.name)

  const list = await agent.get(`/api/admin/groups?teacherId=${teacher.id}`).expect(200)
  assert.equal(list.body.total, 3)

  // Once a group has students, its course can no longer change.
  const { body: other } = await agent.post('/api/admin/courses').send({ name: 'Matematika', monthlyPrice: 400000 }).expect(201)
  await agent.post('/api/admin/students').send(student({ enrollment: { groupId: first.id, joinedDate: '2026-12-18', monthlyFee: 500000 } })).expect(201)
  const locked = await agent.put(`/api/admin/groups/${first.id}`).send(group({ courseId: other.id, teacherId: teacher.id, room: '101-xona' })).expect(409)
  assert.ok(locked.body.fields.courseId)

  const inUse = await agent.delete(`/api/admin/groups/${first.id}`).expect(409)
  assert.equal(inUse.body.code, 'IN_USE')
})

test('finishing a group closes every enrollment', async (t) => {
  const { ctx, agent } = await setup(t)
  await agent.post('/api/admin/courses').send(COURSE).expect(201)
  const { body: g } = await agent.post('/api/admin/groups').send(group()).expect(201)
  await agent.post('/api/admin/students').send(student({ enrollment: { groupId: g.id, joinedDate: '2026-12-01', monthlyFee: 500000 } })).expect(201)

  const { body: finished } = await agent.put(`/api/admin/groups/${g.id}`).send(group({ status: 'finished' })).expect(200)
  assert.equal(finished.members.length, 0)
  assert.equal(finished.formerMembers[0].leftDate, '2026-12-18')
  assert.equal(ctx.db.prepare('SELECT COUNT(*) FROM group_students WHERE left_date IS NULL').pluck().get(), 0)

  const closed = await agent.post(`/api/admin/groups/${g.id}/students`).send({ studentId: 1, joinedDate: '2026-12-18', monthlyFee: 500000 }).expect(409)
  assert.equal(closed.body.code, 'GROUP_FINISHED')
})

// ── Students and monthly billing ─────────────────────────────────────────────

test('billing: the joining month is charged in full, with individual discounts', async (t) => {
  const { ctx, agent } = await setup(t)
  await agent.post('/api/admin/courses').send(COURSE).expect(201)
  const { body: g } = await agent.post('/api/admin/groups').send(group()).expect(201)

  // Joins on the 28th: December is still charged in full.
  const { body: ali } = await agent
    .post('/api/admin/students')
    .send(student({ enrollment: { groupId: g.id, joinedDate: '2026-12-28', monthlyFee: 500000 } }))
    .expect(201)
  assert.deepEqual(charges(ctx, ali.id), [{ period: '2026-12', base_amount: 500000, discount_amount: 0, amount: 500000, status: 'active' }])
  assert.equal(ali.balance, 500000)
  assert.equal(ali.enrollments[0].monthlyAmount, 500000)

  const { body: vali } = await agent
    .post('/api/admin/students')
    .send(student({ fullName: 'Vali Aliyev', phone: '+998901112234', enrollment: { groupId: g.id, joinedDate: '2026-12-18', monthlyFee: 500000, discountType: 'percent', discountValue: 10 } }))
    .expect(201)
  assert.equal(charges(ctx, vali.id)[0].amount, 450000)

  const { body: sobir } = await agent
    .post('/api/admin/students')
    .send(student({ fullName: 'Sobir Karimov', phone: '+998901112235', enrollment: { groupId: g.id, joinedDate: '2026-12-18', monthlyFee: 500000, discountType: 'amount', discountValue: 120000 } }))
    .expect(201)
  assert.equal(charges(ctx, sobir.id)[0].amount, 380000)

  const tooMuch = await agent
    .post('/api/admin/students')
    .send(student({ fullName: 'Xato Chegirma', phone: '+998901112236', enrollment: { groupId: g.id, joinedDate: '2026-12-18', monthlyFee: 500000, discountType: 'percent', discountValue: 150 } }))
    .expect(400)
  assert.ok(tooMuch.body.fields['enrollment.discountValue'])
  assert.equal(ctx.db.prepare("SELECT COUNT(*) FROM students WHERE full_name = 'Xato Chegirma'").pluck().get(), 0, 'nothing saved')

  // New-student notification, once per student.
  assert.equal(ctx.db.prepare("SELECT COUNT(*) FROM notifications WHERE type = 'new_student'").pluck().get(), 3)
})

test('billing: new months, paused groups, inactive students and fee changes', async (t) => {
  const { ctx, agent, clock } = await setup(t)
  await agent.post('/api/admin/courses').send(COURSE).expect(201)
  const { body: g1 } = await agent.post('/api/admin/groups').send(group()).expect(201)
  const { body: g2 } = await agent.post('/api/admin/groups').send(group({ name: 'Pauza guruhi', lessonDays: [2, 4] })).expect(201)

  const enroll = (body) => agent.post('/api/admin/students').send(body).expect(201).then((r) => r.body)
  const ali = await enroll(student({ enrollment: { groupId: g1.id, joinedDate: '2026-12-01', monthlyFee: 500000 } }))
  const vali = await enroll(student({ fullName: 'Vali Aliyev', phone: '+998901112234', enrollment: { groupId: g2.id, joinedDate: '2026-12-01', monthlyFee: 500000 } }))
  const sobir = await enroll(student({ fullName: 'Sobir Karimov', phone: '+998901112235', enrollment: { groupId: g1.id, joinedDate: '2026-12-01', monthlyFee: 500000 } }))

  // Pause one group, deactivate one student, raise Ali's fee from January.
  await agent.put(`/api/admin/groups/${g2.id}`).send(group({ name: 'Pauza guruhi', lessonDays: [2, 4], status: 'paused' })).expect(200)
  const { body: status } = await agent.patch(`/api/admin/students/${sobir.id}/status`).send({ status: 'inactive' }).expect(200)
  assert.equal(status.closedEnrollments, 1)

  clock.set('2027-01-03T05:00:00Z')
  await agent.put(`/api/admin/enrollments/${ali.enrollments[0].id}`).send({ monthlyFee: 600000 }).expect(200)
  await agent.get('/api/admin/dashboard/summary').expect(200)

  assert.deepEqual(charges(ctx, ali.id).map((c) => [c.period, c.amount]), [['2026-12', 500000], ['2027-01', 600000]], 'December keeps its price')
  assert.deepEqual(charges(ctx, vali.id).map((c) => c.period), ['2026-12'], 'paused group: no January charge')
  assert.deepEqual(charges(ctx, sobir.id).map((c) => c.period), ['2026-12'], 'inactive student: no January charge')

  // Resuming the group charges the current month.
  await agent.put(`/api/admin/groups/${g2.id}`).send(group({ name: 'Pauza guruhi', lessonDays: [2, 4], status: 'active' })).expect(200)
  assert.deepEqual(charges(ctx, vali.id).map((c) => c.period), ['2026-12', '2027-01'])

  // A server that was off for two months catches up.
  clock.set('2027-03-02T05:00:00Z')
  await agent.get('/api/admin/students').expect(200)
  assert.deepEqual(charges(ctx, ali.id).map((c) => c.period), ['2026-12', '2027-01', '2027-02', '2027-03'])
})

test('billing: moving groups of one course never charges a month twice; late leave and mistaken enrollments', async (t) => {
  const { ctx, agent, clock } = await setup(t)
  await agent.post('/api/admin/courses').send(COURSE).expect(201)
  const { body: g1 } = await agent.post('/api/admin/groups').send(group()).expect(201)
  const { body: g2 } = await agent.post('/api/admin/groups').send(group({ name: 'IELTS-2', lessonDays: [2, 4] })).expect(201)

  const { body: ali } = await agent.post('/api/admin/students').send(student({ enrollment: { groupId: g1.id, joinedDate: '2026-12-01', monthlyFee: 500000 } })).expect(201)
  const first = ali.enrollments[0].id

  // Moves to group 2 on the 10th.
  await agent.post(`/api/admin/enrollments/${first}/leave`).send({ leftDate: '2026-12-10' }).expect(200)
  const { body: { enrollment: moved } } = await agent.post(`/api/admin/groups/${g2.id}/students`).send({ studentId: ali.id, joinedDate: '2026-12-10', monthlyFee: 500000 }).expect(201)
  assert.equal(charges(ctx, ali.id).length, 1, 'one December charge')

  // In February the leave from group 2 is recorded late, as 31 January.
  clock.set('2027-02-05T05:00:00Z')
  await agent.get('/api/admin/students').expect(200)
  assert.deepEqual(charges(ctx, ali.id).map((c) => c.period), ['2026-12', '2027-01', '2027-02'])
  const early = await agent.post(`/api/admin/enrollments/${moved.id}/leave`).send({ leftDate: '2026-12-01' }).expect(400)
  assert.ok(early.body.fields.leftDate)
  await agent.post(`/api/admin/enrollments/${moved.id}/leave`).send({ leftDate: '2027-01-31' }).expect(200)
  assert.deepEqual(charges(ctx, ali.id).map((c) => c.period), ['2026-12', '2027-01'], 'February charge removed')
  await agent.post(`/api/admin/enrollments/${moved.id}/leave`).send({ leftDate: '2027-02-01' }).expect(409)

  // An enrollment added by mistake is removed with its charges...
  const { body: vali } = await agent.post('/api/admin/students').send(student({ fullName: 'Vali Aliyev', phone: '+998901112234', enrolledDate: '2027-02-05' })).expect(201)
  const { body: { enrollment: mistake } } = await agent.post(`/api/admin/groups/${g1.id}/students`).send({ studentId: vali.id, joinedDate: '2027-02-05', monthlyFee: 500000 }).expect(201)
  assert.equal(charges(ctx, vali.id).length, 1)
  await agent.delete(`/api/admin/enrollments/${mistake.id}`).expect(200)
  assert.equal(charges(ctx, vali.id).length, 0)

  // ...but not once attendance has been recorded for it.
  const { body: { enrollment: again } } = await agent.post(`/api/admin/groups/${g1.id}/students`).send({ studentId: vali.id, joinedDate: '2027-02-05', monthlyFee: 500000 }).expect(201)
  ctx.db.prepare("INSERT INTO attendance (group_id, student_id, lesson_date, status) VALUES (?, ?, '2027-02-05', 'present')").run(g1.id, vali.id)
  const kept = await agent.delete(`/api/admin/enrollments/${again.id}`).expect(409)
  assert.equal(kept.body.code, 'HAS_ATTENDANCE')
})

test('enrollment rules: capacity, duplicates, inactive students', async (t) => {
  const { agent } = await setup(t)
  await agent.post('/api/admin/courses').send(COURSE).expect(201)
  const { body: g } = await agent.post('/api/admin/groups').send(group({ capacity: 1 })).expect(201)
  const { body: ali } = await agent.post('/api/admin/students').send(student()).expect(201)
  const { body: vali } = await agent.post('/api/admin/students').send(student({ fullName: 'Vali Aliyev', phone: '+998901112234' })).expect(201)
  const terms = { joinedDate: '2026-12-18', monthlyFee: 500000 }

  await agent.post(`/api/admin/groups/${g.id}/students`).send({ studentId: ali.id, ...terms }).expect(201)
  assert.equal((await agent.post(`/api/admin/groups/${g.id}/students`).send({ studentId: ali.id, ...terms }).expect(409)).body.code, 'ALREADY_ENROLLED')
  assert.equal((await agent.post(`/api/admin/groups/${g.id}/students`).send({ studentId: vali.id, ...terms }).expect(409)).body.code, 'GROUP_FULL')

  await agent.patch(`/api/admin/students/${vali.id}/status`).send({ status: 'inactive' }).expect(200)
  const { body: g2 } = await agent.post('/api/admin/groups').send(group({ name: 'IELTS-2' })).expect(201)
  assert.equal((await agent.post(`/api/admin/groups/${g2.id}/students`).send({ studentId: vali.id, ...terms }).expect(409)).body.code, 'STUDENT_INACTIVE')

  // The picker hides students who are already in the group.
  const { body: options } = await agent.get(`/api/admin/students/options?excludeGroupId=${g.id}`).expect(200)
  assert.deepEqual(options.items.map((s) => s.fullName), ['Vali Aliyev'])
})

test('students: list filters, profile with schedule, application link and delete rules', async (t) => {
  const { ctx, agent } = await setup(t)
  await agent.post('/api/admin/courses').send(COURSE).expect(201)
  const { body: math } = await agent.post('/api/admin/courses').send({ name: 'Matematika', monthlyPrice: 300000 }).expect(201)
  const { body: g1 } = await agent.post('/api/admin/groups').send(group()).expect(201)
  const { body: g2 } = await agent.post('/api/admin/groups').send(group({ name: 'Matematika-1', courseId: math.id, lessonDays: [2, 4] })).expect(201)

  ctx.db.prepare("INSERT INTO applications (name, phone, course_name, note) VALUES ('Ali Valiyev', '+998901112233', 'Ingliz tili (CEFR)', '')").run()
  const { body: ali } = await agent
    .post('/api/admin/students')
    .send(student({ applicationId: 1, parentName: 'Vali aka', parentPhone: '+998 93 000 00 01', enrollment: { groupId: g1.id, joinedDate: '2026-11-05', monthlyFee: 500000 } }))
    .expect(201)
  assert.deepEqual(ctx.db.prepare('SELECT status, student_id FROM applications WHERE id = 1').get(), { status: 'accepted', student_id: ali.id })
  const twice = await agent.post('/api/admin/students').send(student({ fullName: 'Boshqa', phone: '+998901112299', applicationId: 1 })).expect(409)
  assert.equal(twice.body.code, 'APPLICATION_LINKED')

  await agent.post(`/api/admin/groups/${g2.id}/students`).send({ studentId: ali.id, joinedDate: '2026-12-01', monthlyFee: 300000 }).expect(201)
  const { body: vali } = await agent.post('/api/admin/students').send(student({ fullName: 'Vali Aliyev', phone: '+998935556677' })).expect(201)

  // November + December of English (backdated join) and December of maths.
  ctx.db.exec(`
    INSERT INTO payments (student_id, amount, paid_date, method, idempotency_key) VALUES (${ali.id}, 700000, '2026-12-02', 'cash', 'test-key-0000000001');
    INSERT INTO attendance (group_id, student_id, lesson_date, status) VALUES
      (${g1.id}, ${ali.id}, '2026-12-14', 'present'), (${g1.id}, ${ali.id}, '2026-12-16', 'late'), (${g1.id}, ${ali.id}, '2026-12-18', 'absent');
  `)
  const { body: profile } = await agent.get(`/api/admin/students/${ali.id}`).expect(200)
  assert.equal(profile.parentPhone, '+998930000001')
  assert.equal(profile.enrollments.length, 2)
  assert.deepEqual(profile.finance, { charged: 1300000, paid: 700000, balance: 600000, credit: 0 })
  assert.deepEqual(
    profile.schedule.map((r) => [r.period, r.courseName, r.paid, r.state]),
    [
      ['2026-12', 'Matematika', 0, 'unpaid'],
      ['2026-12', COURSE.name, 200000, 'partial'],
      ['2026-11', COURSE.name, 500000, 'paid'],
    ],
  )
  assert.equal(profile.attendance.total, 3)
  assert.equal(profile.attendance.rate, 67)
  assert.equal(profile.payments.length, 1)

  const byPhone = await agent.get('/api/admin/students?q=93 555').expect(200)
  assert.deepEqual(byPhone.body.items.map((s) => s.id), [vali.id])
  const byParentPhone = await agent.get('/api/admin/students?q=930000001').expect(200)
  assert.deepEqual(byParentPhone.body.items.map((s) => s.id), [ali.id])
  const inMath = await agent.get(`/api/admin/students?courseId=${math.id}`).expect(200)
  assert.deepEqual(inMath.body.items.map((s) => s.id), [ali.id])
  assert.equal(inMath.body.items[0].groups.length, 2)
  const inGroup = await agent.get(`/api/admin/students?groupId=${g2.id}`).expect(200)
  assert.equal(inGroup.body.total, 1)
  const debtors = await agent.get('/api/admin/students?debt=true&sort=debt').expect(200)
  assert.deepEqual(debtors.body.items.map((s) => [s.id, s.balance]), [[ali.id, 600000]])
  const noGroup = (await agent.get(`/api/admin/students?q=${encodeURIComponent('Vali Aliyev')}`).expect(200)).body.items[0]
  assert.deepEqual(noGroup.groups, [])

  const edit = await agent.put(`/api/admin/students/${vali.id}`).send(student({ fullName: 'Vali Aliyev', phone: 'abc' })).expect(400)
  assert.ok(edit.body.fields.phone)
  const { body: edited } = await agent.put(`/api/admin/students/${vali.id}`).send(student({ fullName: 'Vali Aliyev (tahrirlangan)', phone: '+998935556677', notes: 'Kechki guruhni xohlaydi' })).expect(200)
  assert.equal(edited.fullName, 'Vali Aliyev (tahrirlangan)')

  const withPayments = await agent.delete(`/api/admin/students/${ali.id}`).expect(409)
  assert.equal(withPayments.body.code, 'HAS_PAYMENTS')
  await agent.delete(`/api/admin/students/${vali.id}`).expect(200)
  await agent.get(`/api/admin/students/${vali.id}`).expect(404)
})

test('global search links groups to their page', async (t) => {
  const { agent } = await setup(t)
  await agent.post('/api/admin/courses').send(COURSE).expect(201)
  const { body: g } = await agent.post('/api/admin/groups').send(group()).expect(201)
  const { body } = await agent.get('/api/admin/search?q=IELTS').expect(200)
  assert.deepEqual(body.results.find((r) => r.type === 'group'), { type: 'group', id: g.id, title: 'IELTS-1', subtitle: COURSE.name, link: `/admin/groups/${g.id}` })
})
