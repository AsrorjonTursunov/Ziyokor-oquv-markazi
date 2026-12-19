import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import http from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import { ConfigError, createConfig } from '../config/env.js'
import { openDatabase } from '../database/db.js'
import { runMigrations } from '../database/migrate.js'
import { BackupError, MIRROR_DIR, createBackup, listBackups, restoreBackup, timestamp } from '../database/backup.js'

const BACKEND = fileURLToPath(new URL('..', import.meta.url))
const at = (iso) => new Date(iso)

function setup(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'ziyokor-backup-'))
  const paths = {
    dbPath: path.join(root, 'data', 'ziyokor.db'),
    backupDir: path.join(root, 'backups'),
    uploadDir: path.join(root, 'uploads'),
  }
  const db = openDatabase(paths.dbPath)
  runMigrations(db)
  mkdirSync(paths.uploadDir)
  writeFileSync(path.join(paths.uploadDir, 'logo-aaaaaaaaaaaaaaaaaa.png'), 'logo')
  writeFileSync(path.join(paths.uploadDir, 'teacher-bbbbbbbbbbbbbbbbbb.webp'), 'photo')
  writeFileSync(path.join(paths.uploadDir, '.teacher-cccccccccccccccccc.webp.tmp'), 'unfinished')
  const state = { db }
  t.after(() => {
    if (state.db.open) state.db.close()
    rmSync(root, { recursive: true, force: true })
  })
  return { root, paths, state }
}

const addCourse = (db, name) => db.prepare('INSERT INTO courses (name, monthly_price) VALUES (?, 500000)').run(name)
const courseNames = (file) => {
  const db = new Database(file, { readonly: true, fileMustExist: true })
  try {
    return db.prepare('SELECT name FROM courses ORDER BY id').pluck().all()
  } finally {
    db.close()
  }
}

test('file names use the centre’s local time', () => {
  assert.equal(timestamp('Asia/Tashkent', at('2026-12-18T22:30:05Z')), '20261219-033005')
})

test('backup: a verified copy taken while the server is writing, images mirrored, old copies rotated', (t) => {
  const { paths, state } = setup(t)
  // The "server" keeps its connection open; this row is still only in the WAL file.
  addCourse(state.db, 'Ingliz tili')

  const first = createBackup({ ...paths, keep: 2, at: at('2026-12-18T22:00:00Z') })
  assert.equal(path.basename(first.file), 'ziyokor-20261219-030000.db')
  assert.deepEqual(courseNames(first.file), ['Ingliz tili'])
  assert.ok(first.version >= 6)
  assert.deepEqual(first.images, { copied: 2, total: 2 })
  // One self-contained file: no -wal/-shm next to it, no temporary files left.
  assert.deepEqual(readdirSync(paths.backupDir).sort(), [MIRROR_DIR, 'ziyokor-20261219-030000.db'])
  assert.deepEqual(readdirSync(path.join(paths.backupDir, MIRROR_DIR)).sort(), ['logo-aaaaaaaaaaaaaaaaaa.png', 'teacher-bbbbbbbbbbbbbbbbbb.webp'])

  // Images already in the mirror are not copied again; new ones are.
  writeFileSync(path.join(paths.uploadDir, 'certificate-dddddddddddddddddd.jpg'), 'cert')
  addCourse(state.db, 'Matematika')
  const second = createBackup({ ...paths, keep: 2, at: at('2026-12-19T22:00:00Z') })
  assert.deepEqual(second.images, { copied: 1, total: 3 })
  assert.deepEqual(courseNames(second.file), ['Ingliz tili', 'Matematika'])

  // Rotation deletes only the oldest nightly copies, never other backups.
  writeFileSync(path.join(paths.backupDir, 'pre-migration-v7-2026-12-01.db'), '')
  const third = createBackup({ ...paths, keep: 2, at: at('2026-12-20T22:00:00Z') })
  assert.deepEqual(third.removed, ['ziyokor-20261219-030000.db'])
  assert.deepEqual(
    listBackups(paths.backupDir).map((b) => [b.name, b.kind]).sort(),
    [
      ['pre-migration-v7-2026-12-01.db', 'pre-migration'],
      ['ziyokor-20261220-030000.db', 'scheduled'],
      ['ziyokor-20261221-030000.db', 'scheduled'],
    ],
  )

  assert.throws(() => createBackup({ ...paths, at: at('2026-12-20T22:00:00Z') }), BackupError, 'same second twice')
  assert.throws(() => createBackup({ ...paths, dbPath: path.join(paths.backupDir, 'missing.db') }), /topilmadi/)
})

test('restore: replaces the database with a verified copy, keeps the current one, brings images back', (t) => {
  const { paths, state } = setup(t)
  addCourse(state.db, 'Ingliz tili')
  const backup = createBackup({ ...paths, at: at('2026-12-18T22:00:00Z') })

  // Later changes: a new course, and an image deleted from the uploads folder.
  addCourse(state.db, 'Matematika')
  rmSync(path.join(paths.uploadDir, 'logo-aaaaaaaaaaaaaaaaaa.png'))
  state.db.close() // the server is stopped before a restore

  const result = restoreBackup({ ...paths, source: path.basename(backup.file), at: at('2026-12-19T08:00:00Z') })
  assert.equal(result.file, backup.file)
  assert.deepEqual(courseNames(paths.dbPath), ['Ingliz tili'])
  assert.equal(path.basename(result.previous), 'pre-restore-20261219-130000.db')
  assert.deepEqual(courseNames(result.previous), ['Ingliz tili', 'Matematika'], 'nothing is lost: the replaced database is kept')
  assert.deepEqual(result.images, { copied: 1, total: 2 })
  assert.ok(existsSync(path.join(paths.uploadDir, 'logo-aaaaaaaaaaaaaaaaaa.png')))
  assert.ok(!existsSync(`${paths.dbPath}.restore.tmp`))

  // The server opens the restored database normally.
  const reopened = openDatabase(paths.dbPath)
  assert.equal(reopened.pragma('integrity_check', { simple: true }), 'ok')
  assert.deepEqual(runMigrations(reopened), [])
  reopened.close()
  // A restore can be undone with the copy it kept.
  restoreBackup({ ...paths, source: result.previous, at: at('2026-12-19T09:00:00Z') })
  assert.deepEqual(courseNames(paths.dbPath), ['Ingliz tili', 'Matematika'])
})

test('restore refuses files that are not healthy ZIYOKOR databases and changes nothing', (t) => {
  const { root, paths, state } = setup(t)
  addCourse(state.db, 'Ingliz tili')
  state.db.close()

  const notDb = path.join(root, 'eski.db')
  writeFileSync(notDb, 'bu baza emas'.repeat(100))
  const other = path.join(root, 'boshqa.db')
  new Database(other).exec('CREATE TABLE t (x)').close()

  assert.throws(() => restoreBackup({ ...paths, source: notDb }), /ochib bo‘lmadi/)
  assert.throws(() => restoreBackup({ ...paths, source: other }), /ZIYOKOR ma’lumotlar bazasi emas/)
  assert.throws(() => restoreBackup({ ...paths, source: 'yoq.db' }), /topilmadi/)
  assert.deepEqual(courseNames(paths.dbPath), ['Ingliz tili'])
  assert.ok(!existsSync(`${paths.dbPath}.restore.tmp`))
  assert.ok(!existsSync(paths.backupDir) || listBackups(paths.backupDir).length === 0, 'no copies made for a refused restore')
})

test('command line: npm run backup and npm run restore', (t) => {
  const { paths, state } = setup(t)
  addCourse(state.db, 'Ingliz tili')
  state.db.close()
  // PORT points nowhere, so restore does not mistake the dev server for this one.
  const env = { ...process.env, NODE_ENV: 'test', DB_PATH: paths.dbPath, BACKUP_DIR: paths.backupDir, UPLOAD_DIR: paths.uploadDir, BACKUP_KEEP: '5', PORT: '4999', LOG_LEVEL: 'silent' }
  const run = (script, args = [], input = '') => spawnSync(process.execPath, [path.join('scripts', script), ...args], { cwd: BACKEND, env, input, encoding: 'utf8' })

  const made = run('backup.js')
  assert.equal(made.status, 0, made.stderr)
  assert.match(made.stdout, /Zaxira nusxa tayyor: .*ziyokor-\d{8}-\d{6}\.db/)
  assert.match(made.stdout, /jami 2 ta, 2 tasi yangi/)
  const [name] = listBackups(paths.backupDir).map((b) => b.name)

  const listed = run('restore.js')
  assert.equal(listed.status, 0, listed.stderr)
  assert.match(listed.stdout, new RegExp(`${name}.*kunlik`))

  const refused = run('restore.js', [name], 'yo‘q\n')
  assert.equal(refused.status, 1)
  assert.match(refused.stderr, /Bekor qilindi/)
  assert.equal(listBackups(paths.backupDir).length, 1, 'a refused restore makes no copies')

  const restored = run('restore.js', [name], 'TIKLASH\n')
  assert.equal(restored.status, 0, restored.stderr)
  assert.match(restored.stdout, /Tiklandi/)
  assert.deepEqual(courseNames(paths.dbPath), ['Ingliz tili'])
})

test('restore will not run while the server is answering', async (t) => {
  const { paths, state } = setup(t)
  state.db.close()
  const { file } = createBackup({ ...paths, at: at('2026-12-18T22:00:00Z') })
  const server = http.createServer((req, res) => res.writeHead(req.url === '/api/health' ? 200 : 404).end('{}'))
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())

  const env = { ...process.env, NODE_ENV: 'test', DB_PATH: paths.dbPath, BACKUP_DIR: paths.backupDir, UPLOAD_DIR: paths.uploadDir, HOST: '127.0.0.1', PORT: String(server.address().port) }
  const child = spawn(process.execPath, [path.join('scripts', 'restore.js'), path.basename(file), '--yes'], { cwd: BACKEND, env })
  let stderr = ''
  child.stderr.on('data', (chunk) => (stderr += chunk))
  const code = await new Promise((resolve) => child.on('close', resolve))
  assert.equal(code, 1)
  assert.match(stderr, /Server ishlab turibdi/)
  assert.equal(listBackups(paths.backupDir).length, 1, 'nothing was replaced or copied')
})

test('BACKUP_KEEP: 30 nightly copies by default, 1..365 allowed', () => {
  assert.equal(createConfig({ NODE_ENV: 'test' }).backupKeep, 30)
  assert.equal(createConfig({ NODE_ENV: 'test', BACKUP_KEEP: '7' }).backupKeep, 7)
  for (const bad of ['0', '366', 'har kuni']) assert.throws(() => createConfig({ NODE_ENV: 'test', BACKUP_KEEP: bad }), ConfigError)
})
