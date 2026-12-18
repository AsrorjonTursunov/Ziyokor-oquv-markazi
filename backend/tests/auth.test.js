import { test } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { ADMIN, createAdmin, createTestContext, loginAgent } from './helpers.js'

const cookieOf = (res) => (res.headers['set-cookie'] ?? []).find((c) => c.includes('ziyokor.sid'))

test('login sets a hardened session cookie and never returns the password hash', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const res = await ctx.agent().post('/api/auth/login').send({ username: ADMIN.username, password: ADMIN.password })
  assert.equal(res.status, 200)
  assert.deepEqual(Object.keys(res.body.admin).sort(), ['fullName', 'id', 'lastLoginAt', 'username'])
  assert.doesNotMatch(JSON.stringify(res.body), /\$2[aby]\$/)
  const cookie = cookieOf(res)
  assert.match(cookie, /HttpOnly/)
  assert.match(cookie, /SameSite=Strict/)
  assert.match(cookie, /Path=\//)
})

test('wrong password and unknown user get the same generic answer', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const wrongPassword = await ctx.agent().post('/api/auth/login').send({ username: ADMIN.username, password: 'notogri-parol-123' })
  const unknownUser = await ctx.agent().post('/api/auth/login').send({ username: 'begona', password: 'notogri-parol-123' })
  assert.equal(wrongPassword.status, 401)
  assert.equal(unknownUser.status, 401)
  assert.equal(wrongPassword.body.error, unknownUser.body.error)
  assert.equal(cookieOf(wrongPassword), undefined)
})

test('username is case-insensitive; missing fields are validated', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  await ctx.agent().post('/api/auth/login').send({ username: 'DIREKTOR', password: ADMIN.password }).expect(200)
  const res = await ctx.agent().post('/api/auth/login').send({ username: '' })
  assert.equal(res.status, 400)
  assert.ok(res.body.fields.username && res.body.fields.password)
})

test('session gives access to /me and admin routes until logout', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  await request(ctx.app).get('/api/auth/me').expect(401)
  await request(ctx.app).get('/api/admin/dashboard/summary').expect(401)

  const agent = await loginAgent(ctx)
  const me = await agent.get('/api/auth/me').expect(200)
  assert.equal(me.body.admin.username, ADMIN.username)
  await agent.get('/api/admin/dashboard/summary').expect(200)

  await agent.post('/api/auth/logout').expect(204)
  await agent.get('/api/auth/me').expect(401)
  assert.equal(ctx.db.prepare('SELECT COUNT(*) FROM sessions').pluck().get(), 0)
})

test('each login issues a new session id (no session fixation)', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const agent = ctx.agent()
  const first = cookieOf(await agent.post('/api/auth/login').send(ADMIN))
  const second = cookieOf(await agent.post('/api/auth/login').send(ADMIN))
  assert.notEqual(first.split(';')[0], second.split(';')[0])
})

test('5 failed logins from one IP lock further attempts; successful logins are not counted', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const agent = ctx.agent()
  for (let i = 0; i < 3; i++) await agent.post('/api/auth/login').send(ADMIN).expect(200)
  for (let i = 0; i < 5; i++) await agent.post('/api/auth/login').send({ username: ADMIN.username, password: 'xato-parol-0000' }).expect(401)
  const locked = await agent.post('/api/auth/login').send(ADMIN)
  assert.equal(locked.status, 429)
  assert.equal(locked.body.code, 'LOGIN_RATE_LIMITED')
})

test('changing the password signs out existing sessions', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const agent = await loginAgent(ctx)
  await ctx.services.auth.setPassword(ADMIN.username, 'Yangi-Kuchli-Parol-77')
  const res = await agent.get('/api/auth/me')
  assert.equal(res.status, 401)
  assert.equal(res.body.code, 'SESSION_REVOKED')
  await loginAgent(ctx, { username: ADMIN.username, password: 'Yangi-Kuchli-Parol-77' })
})

test('sessions older than SESSION_MAX_DAYS are rejected even if active', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const agent = await loginAgent(ctx)
  const row = ctx.db.prepare('SELECT sid, data FROM sessions').get()
  const data = JSON.parse(row.data)
  data.createdAt = Date.now() - 8 * 86_400_000
  ctx.db.prepare('UPDATE sessions SET data = ? WHERE sid = ?').run(JSON.stringify(data), row.sid)
  const res = await agent.get('/api/auth/me')
  assert.equal(res.status, 401)
  assert.equal(res.body.code, 'SESSION_EXPIRED')
})

test('only one admin can be created and weak passwords are refused', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await assert.rejects(ctx.services.auth.createAdmin({ username: 'admin', password: 'qisqa' }), /kamida 10/)
  await assert.rejects(ctx.services.auth.createAdmin({ username: 'admin', password: 'password123' }), /oddiy/)
  await assert.rejects(ctx.services.auth.createAdmin({ username: 'admin', password: 'admin-parol-2026' }), /login/)
  await assert.rejects(ctx.services.auth.createAdmin({ username: 'a b', password: 'Kuchli-Parol-2026!' }), /Login/)
  await createAdmin(ctx)
  await assert.rejects(createAdmin(ctx, { username: 'ikkinchi' }), /allaqachon/)
  const hash = ctx.db.prepare('SELECT password_hash FROM admins').pluck().get()
  assert.match(hash, /^\$2[aby]\$/)
})

test('production cookie is Secure with the __Host- prefix behind the trusted proxy', async (t) => {
  const ctx = createTestContext({ env: { NODE_ENV: 'production', SERVE_FRONTEND: 'false', BCRYPT_ROUNDS: '10', LOG_LEVEL: 'silent' } })
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const res = await request(ctx.app).post('/api/auth/login').set('X-Forwarded-Proto', 'https').send(ADMIN)
  assert.equal(res.status, 200)
  const cookie = res.headers['set-cookie'].find((c) => c.startsWith('__Host-ziyokor.sid='))
  assert.ok(cookie, 'expected __Host- cookie')
  assert.match(cookie, /Secure/)
  assert.doesNotMatch(cookie, /Domain=/)
})
