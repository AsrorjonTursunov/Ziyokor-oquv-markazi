import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { createTestContext } from './helpers.js'

// A tiny stand-in for frontend/dist so the production static serving can be tested.
function fakeDist() {
  const dir = mkdtempSync(path.join(tmpdir(), 'ziyokor-dist-'))
  mkdirSync(path.join(dir, 'assets'))
  writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>ZIYOKOR</title><div id="root"></div>')
  writeFileSync(path.join(dir, 'assets', 'index-abc123.js'), 'console.log(1)')
  writeFileSync(path.join(dir, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>')
  return dir
}

test('production serves the built frontend with correct caching and SPA fallback', async (t) => {
  const dist = fakeDist()
  const ctx = createTestContext({ env: { SERVE_FRONTEND: 'true', FRONTEND_DIST: dist } })
  t.after(() => {
    ctx.close()
    rmSync(dist, { recursive: true, force: true })
  })
  const app = request(ctx.app)

  const asset = await app.get('/assets/index-abc123.js').expect(200)
  assert.match(asset.headers['cache-control'], /max-age=31536000/)
  assert.match(asset.headers['cache-control'], /immutable/)

  for (const route of ['/', '/admin/login', '/admin/dashboard', '/admin/students/12']) {
    const page = await app.get(route).expect(200)
    assert.match(page.text, /<div id="root">/, route)
    assert.equal(page.headers['cache-control'], 'no-cache', route)
  }

  await app.get('/favicon.svg').expect(200)
  // Missing files are real 404s, not the HTML page.
  await app.get('/bino.jpg').expect(404)
  await app.get('/assets/missing-file.js').expect(404)
  // The API keeps its own JSON 404.
  const api = await app.get('/api/nope').expect(404)
  assert.match(api.headers['content-type'], /json/)
})
