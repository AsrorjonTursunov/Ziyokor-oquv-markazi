import { test } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createConfig } from '../config/env.js'
import { ADMIN, createAdmin, createTestContext, loginAgent } from './helpers.js'

test('security headers are set and the framework is not advertised', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  const res = await request(ctx.app).get('/api/health').expect(200)
  assert.equal(res.headers['x-powered-by'], undefined)
  assert.equal(res.headers['x-content-type-options'], 'nosniff')
  assert.match(res.headers['content-security-policy'], /default-src 'self'/)
  assert.match(res.headers['content-security-policy'], /frame-ancestors 'none'/)
  assert.equal(res.headers['cache-control'], 'no-store')
  assert.ok(res.headers['x-request-id'])
})

test('state-changing requests from another origin are refused', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const evil = await request(ctx.app).post('/api/auth/login').set('Origin', 'https://evil.example').send(ADMIN)
  assert.equal(evil.status, 403)
  assert.equal(evil.body.code, 'CSRF_REJECTED')

  const opaque = await request(ctx.app).post('/api/auth/login').set('Origin', 'null').send(ADMIN)
  assert.equal(opaque.status, 403)

  const evilReferer = await request(ctx.app).post('/api/auth/login').set('Referer', 'https://evil.example/page').send(ADMIN)
  assert.equal(evilReferer.status, 403)

  const same = await request(ctx.app).post('/api/auth/login').set('Host', 'ziyokor.test').set('Origin', 'http://ziyokor.test').send(ADMIN)
  assert.equal(same.status, 200)
})

test('origins listed in APP_ORIGIN are accepted', async (t) => {
  const ctx = createTestContext({ env: { APP_ORIGIN: 'https://ziyokor.uz' } })
  t.after(() => ctx.close())
  await createAdmin(ctx)
  await request(ctx.app).post('/api/auth/login').set('Origin', 'https://ziyokor.uz').send(ADMIN).expect(200)
})

test('unknown API routes return JSON 404, not HTML', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  const res = await request(ctx.app).get('/api/does-not-exist').expect(404)
  assert.match(res.headers['content-type'], /json/)
  assert.equal(res.body.code, 'NOT_FOUND')
})

test('unexpected errors return a generic message without internals', async (t) => {
  const ctx = createTestContext()
  t.after(() => ctx.close())
  await createAdmin(ctx)
  const agent = await loginAgent(ctx)
  // Break the dashboard on purpose: its tables no longer exist.
  ctx.db.pragma('foreign_keys = OFF')
  ctx.db.exec('DROP TABLE payments')
  const res = await agent.get('/api/admin/dashboard/summary')
  assert.equal(res.status, 500)
  assert.equal(res.body.error, 'So‘rovni bajarib bo‘lmadi.')
  assert.ok(res.body.requestId)
  assert.doesNotMatch(JSON.stringify(res.body), /payments|sqlite|stack/i)
})

test('production refuses to start without a strong SESSION_SECRET or with TRUST_PROXY=true', () => {
  assert.throws(() => createConfig({ NODE_ENV: 'production' }), /SESSION_SECRET/)
  assert.throws(() => createConfig({ NODE_ENV: 'production', SESSION_SECRET: 'short' }), /32/)
  assert.throws(() => createConfig({ NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(40), TRUST_PROXY: 'true' }), /TRUST_PROXY/)
  assert.throws(() => createConfig({ PORT: 'abc' }), /PORT/)
  const prod = createConfig({ NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(40) })
  assert.equal(prod.cookieSecure, true)
  assert.equal(prod.trustProxy, 'loopback')
  assert.equal(prod.host, '127.0.0.1')
  assert.equal(prod.bcryptRounds, 12)
})
