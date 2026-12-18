import request from 'supertest'
import { createConfig } from '../config/env.js'
import { openDatabase } from '../database/db.js'
import { runMigrations } from '../database/migrate.js'
import { createApp } from '../app.js'
import { createClock } from '../utils/clock.js'
import { silentLogger } from '../utils/logger.js'

export const ADMIN = { username: 'direktor', password: 'Kuchli-Parol-2026!', fullName: 'Test Admin' }

/** A fresh app with its own in-memory database for every test. */
export function createTestContext({ env = {}, now } = {}) {
  const config = createConfig({ NODE_ENV: 'test', SESSION_SECRET: 's'.repeat(40), DB_PATH: ':memory:', ...env })
  const db = openDatabase(':memory:')
  runMigrations(db)
  const clock = createClock(config.timezone, now)
  const app = createApp({ config, db, log: silentLogger, clock })
  return {
    app,
    db,
    config,
    services: app.locals.services,
    agent: () => request.agent(app),
    close() {
      app.locals.close()
      db.close()
    },
  }
}

export async function createAdmin(ctx, overrides = {}) {
  return ctx.services.auth.createAdmin({ ...ADMIN, ...overrides })
}

/** Returns a supertest agent that carries a logged-in admin session cookie. */
export async function loginAgent(ctx, credentials = ADMIN) {
  const agent = ctx.agent()
  const res = await agent.post('/api/auth/login').send({ username: credentials.username, password: credentials.password })
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`)
  return agent
}
