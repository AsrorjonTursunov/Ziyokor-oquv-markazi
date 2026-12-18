// Forward-only schema migrations.
// Each file in ./migrations is named NNN_description.sql and runs exactly once, inside
// a transaction. Before changing a database that already holds data, a full copy is
// written to the backup directory so a failed or unwanted migration never loses data.
import { chmodSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const MIGRATIONS_DIR = fileURLToPath(new URL('./migrations/', import.meta.url))
const FILE_PATTERN = /^(\d{3})_([a-z0-9_]+)\.sql$/

export function listMigrations(dir = MIGRATIONS_DIR) {
  const migrations = readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => {
      const match = FILE_PATTERN.exec(file)
      if (!match) throw new Error(`Migratsiya fayli nomi noto‘g‘ri: ${file}`)
      return { version: Number(match[1]), name: match[2], file: path.join(dir, file) }
    })
  const versions = new Set()
  for (const m of migrations) {
    if (versions.has(m.version)) throw new Error(`Migratsiya versiyasi takrorlangan: ${m.version}`)
    versions.add(m.version)
  }
  return migrations
}

function hasUserTables(db) {
  return Boolean(
    db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'schema_migrations' LIMIT 1")
      .get(),
  )
}

function backupDatabase(db, backupDir, label) {
  mkdirSync(backupDir, { recursive: true, mode: 0o700 })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const file = path.join(backupDir, `${label}-${stamp}.db`)
  db.prepare('VACUUM INTO ?').run(file) // consistent snapshot, even with WAL
  try {
    chmodSync(file, 0o600) // backups contain personal and financial data
  } catch {
    /* not supported on every filesystem */
  }
  return file
}

/**
 * Applies pending migrations. Returns the list of migrations that were applied.
 * @param {import('better-sqlite3').Database} db
 */
export function runMigrations(db, { dir = MIGRATIONS_DIR, backupDir = null, log = () => {} } = {}) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version    INTEGER PRIMARY KEY,
    name       TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`)
  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').pluck().all())
  const pending = listMigrations(dir).filter((m) => !applied.has(m.version))
  if (pending.length === 0) return []

  if (backupDir && !db.memory && hasUserTables(db)) {
    const file = backupDatabase(db, backupDir, `pre-migration-v${pending[0].version}`)
    log(`Migratsiyadan oldin zaxira nusxa olindi: ${file}`)
  }

  const record = db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)')
  for (const migration of pending) {
    const sql = readFileSync(migration.file, 'utf8')
    db.transaction(() => {
      db.exec(sql)
      record.run(migration.version, migration.name)
    })()
    log(`Migratsiya bajarildi: ${String(migration.version).padStart(3, '0')}_${migration.name}`)
  }

  const violations = db.pragma('foreign_key_check')
  if (violations.length) {
    throw new Error(`Migratsiyadan keyin bog‘liqlik xatolari topildi: ${JSON.stringify(violations.slice(0, 5))}`)
  }
  return pending
}
