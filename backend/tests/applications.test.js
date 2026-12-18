import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTestContext } from './helpers.js'

const valid = { name: 'Ali Valiyev', phone: '+998901112233', course: 'Ingliz tili (CEFR)', note: 'Kechki guruh' }

test('valid application is saved and creates an admin notification', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  const res = await ctx.agent().post('/api/applications').send(valid)
  assert.equal(res.status, 201)
  assert.deepEqual(res.body, { ok: true })

  const row = ctx.db.prepare('SELECT * FROM applications').get()
  assert.equal(row.name, 'Ali Valiyev')
  assert.equal(row.course_name, 'Ingliz tili (CEFR)')
  assert.equal(row.status, 'new')
  assert.equal(ctx.services.notifications.unreadCount(), 1)
})

test('application links to an existing active course by name', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  ctx.db.prepare("INSERT INTO courses (name, monthly_price) VALUES ('Ingliz tili (CEFR)', 500000)").run()
  await ctx.agent().post('/api/applications').send({ ...valid, course: 'ingliz tili (cefr)' }).expect(201)
  assert.equal(ctx.db.prepare('SELECT course_id FROM applications').pluck().get(), 1)
})

test('invalid input keeps the stage-1 message and adds per-field details', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  const res = await ctx.agent().post('/api/applications').send({ name: 'Al', phone: '901112233', course: '' })
  assert.equal(res.status, 400)
  assert.equal(res.body.error, 'Ism, telefon (+998901234567) va kursni to‘g‘ri kiriting.')
  assert.deepEqual(Object.keys(res.body.fields).sort(), ['course', 'name', 'phone'])

  const wrongTypes = await ctx.agent().post('/api/applications').send({ name: ['x'], phone: 998901112233, course: {} })
  assert.equal(wrongTypes.status, 400)
  assert.equal(ctx.db.prepare('SELECT COUNT(*) FROM applications').pluck().get(), 0)
})

test('the same phone and course within 10 minutes is rejected as a duplicate', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await ctx.agent().post('/api/applications').send(valid).expect(201)
  const res = await ctx.agent().post('/api/applications').send(valid)
  assert.equal(res.status, 409)
  assert.equal(res.body.error, 'Bu ariza allaqachon yuborilgan.')
  assert.equal(ctx.services.notifications.unreadCount(), 1)
})

test('malformed JSON and non-JSON bodies are rejected', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  const broken = await ctx.agent().post('/api/applications').set('Content-Type', 'application/json').send('{"name":')
  assert.equal(broken.status, 400)
  assert.equal(broken.body.code, 'INVALID_JSON')

  const form = await ctx.agent().post('/api/applications').type('form').send('name=Ali&phone=%2B998901112233&course=X')
  assert.equal(form.status, 415)
})

test('more than 10 submissions from one IP in 10 minutes are rate limited', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  const agent = ctx.agent()
  for (let i = 0; i < 10; i++) {
    await agent.post('/api/applications').send({ ...valid, phone: `+99890111${String(i).padStart(4, '0')}` })
  }
  const res = await agent.post('/api/applications').send({ ...valid, phone: '+998909999999' })
  assert.equal(res.status, 429)
  assert.equal(res.body.error, '10 daqiqadan so‘ng qayta yuboring.')
})
