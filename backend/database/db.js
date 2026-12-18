import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

/**
 * Opens the SQLite database with the settings every connection needs.
 * The caller owns the connection and must close it on shutdown.
 */
export function openDatabase(file) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true })
  const db = new Database(file)
  db.pragma('journal_mode = WAL') // readers never block the writer
  db.pragma('foreign_keys = ON') // enforce relations between tables
  db.pragma('busy_timeout = 5000') // wait instead of failing when the file is briefly locked
  db.pragma('synchronous = NORMAL') // safe with WAL, much faster than FULL
  return db
}
