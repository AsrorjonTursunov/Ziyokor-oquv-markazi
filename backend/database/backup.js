// Backups and restore.
//
// A backup is a verified copy of the SQLite database plus every uploaded image.
// Images are mirrored instead of copied each time: upload names are random and a
// file is never changed after it is saved, so a file already in the mirror never
// needs copying again, and an older database copy still finds the images it uses.
import Database from 'better-sqlite3'
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'

/** Name of the image mirror inside the backup directory. */
export const MIRROR_DIR = 'uploads'
// Only the nightly copies are rotated. Copies taken before a migration or a restore
// are kept until someone deletes them.
const SCHEDULED = /^ziyokor-\d{8}-\d{6}\.db$/
const KINDS = [
  [SCHEDULED, 'scheduled'],
  [/^pre-migration-/, 'pre-migration'],
  [/^pre-restore-/, 'pre-restore'],
]

export class BackupError extends Error {
  constructor(message) {
    super(message)
    this.name = 'BackupError'
  }
}

/** 'YYYYMMDD-HHMMSS' in the centre's time zone, used in backup file names. */
export function timestamp(timeZone, at = new Date()) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  })
  const p = Object.fromEntries(format.formatToParts(at).map((x) => [x.type, x.value]))
  return `${p.year}${p.month}${p.day}-${p.hour}${p.minute}${p.second}`
}

// Backups hold personal and financial data: readable by the app's own user only.
function restrict(file, mode = 0o600) {
  try {
    chmodSync(file, mode)
  } catch {
    /* not supported on every filesystem */
  }
}

/**
 * Checks that `file` is a healthy ZIYOKOR database and turns it into one
 * self-contained file (no -wal/-shm next to it). Returns its schema version.
 * Only ever called on a temporary copy, never on a backup the user chose.
 */
function verifyCopy(file) {
  let db
  try {
    db = new Database(file, { fileMustExist: true })
    const integrity = db.pragma('integrity_check', { simple: true })
    if (integrity !== 'ok') throw new BackupError(`Fayl buzilgan (${integrity}).`)
    const hasSchema = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'").get()
    if (!hasSchema) throw new BackupError('Bu ZIYOKOR ma’lumotlar bazasi emas.')
    const version = db.prepare('SELECT MAX(version) FROM schema_migrations').pluck().get()
    db.pragma('journal_mode = DELETE')
    return version ?? 0
  } catch (error) {
    if (error instanceof BackupError) throw error
    // SQLITE_NOTADB and friends: not a database at all.
    throw new BackupError(`Faylni ma’lumotlar bazasi sifatida ochib bo‘lmadi (${error.code ?? error.message}).`)
  } finally {
    db?.close()
  }
}

/** A consistent copy of a database that may be in use (WAL included), verified. */
function snapshot(dbPath, target) {
  const temp = path.join(path.dirname(target), `.${path.basename(target)}.tmp`)
  rmSync(temp, { force: true })
  let failure = null
  const source = new Database(dbPath, { fileMustExist: true })
  try {
    source.pragma('busy_timeout = 5000')
    source.prepare('VACUUM INTO ?').run(temp)
  } catch (error) {
    failure = error
  } finally {
    source.close()
  }
  if (failure) {
    rmSync(temp, { force: true }) // a half-written copy
    throw failure
  }
  try {
    const version = verifyCopy(temp)
    renameSync(temp, target)
    restrict(target)
    return version
  } catch (error) {
    rmSync(temp, { force: true })
    throw error
  }
}

/** Copies images that the target does not have yet (or has incomplete). */
export function mirrorUploads(sourceDir, targetDir) {
  const result = { copied: 0, total: 0 }
  if (!existsSync(sourceDir)) return result
  mkdirSync(targetDir, { recursive: true, mode: 0o700 })
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    // Dot files are unfinished uploads (".name.tmp").
    if (!entry.isFile() || entry.name.startsWith('.')) continue
    result.total++
    const from = path.join(sourceDir, entry.name)
    const to = path.join(targetDir, entry.name)
    if (existsSync(to) && statSync(to).size === statSync(from).size) continue
    const temp = path.join(targetDir, `.${entry.name}.tmp`)
    copyFileSync(from, temp)
    renameSync(temp, to)
    restrict(to)
    result.copied++
  }
  return result
}

/** Deletes the oldest nightly copies, keeping the newest `keep`. Returns the deleted names. */
export function pruneBackups(backupDir, keep) {
  const scheduled = readdirSync(backupDir).filter((name) => SCHEDULED.test(name)).sort().reverse()
  const removed = scheduled.slice(keep)
  for (const name of removed) rmSync(path.join(backupDir, name), { force: true })
  return removed
}

/** Every database copy in the backup directory, newest first. */
export function listBackups(backupDir) {
  if (!existsSync(backupDir)) return []
  return readdirSync(backupDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.db') && !entry.name.startsWith('.'))
    .map((entry) => {
      const file = path.join(backupDir, entry.name)
      const { size, mtime } = statSync(file)
      const kind = KINDS.find(([pattern]) => pattern.test(entry.name))?.[1] ?? 'other'
      return { name: entry.name, file, size, modifiedAt: mtime, kind }
    })
    .sort((a, b) => b.modifiedAt - a.modifiedAt || b.name.localeCompare(a.name))
}

/**
 * Nightly backup: a verified database copy, the image mirror, and rotation.
 * Safe while the server is running.
 */
export function createBackup({ dbPath, backupDir, uploadDir, keep = 30, timeZone = 'Asia/Tashkent', at = new Date() }) {
  if (!existsSync(dbPath)) throw new BackupError(`Ma’lumotlar bazasi topilmadi: ${dbPath}`)
  mkdirSync(backupDir, { recursive: true, mode: 0o700 })
  const file = path.join(backupDir, `ziyokor-${timestamp(timeZone, at)}.db`)
  if (existsSync(file)) throw new BackupError(`Bu nomdagi zaxira nusxa allaqachon bor: ${file}`)
  const version = snapshot(dbPath, file)
  const images = mirrorUploads(uploadDir, path.join(backupDir, MIRROR_DIR))
  const removed = pruneBackups(backupDir, keep)
  return { file, size: statSync(file).size, version, images, removed }
}

/** A name from the backup directory, or a path to a file anywhere. */
export function resolveBackupFile(backupDir, source) {
  if (!source) throw new BackupError('Qaysi zaxira nusxadan tiklash kerakligini ko‘rsating.')
  const inBackupDir = path.join(backupDir, path.basename(source))
  const candidates = path.basename(source) === source ? [inBackupDir, path.resolve(source)] : [path.resolve(source)]
  const file = candidates.find((candidate) => existsSync(candidate) && statSync(candidate).isFile())
  if (!file) throw new BackupError(`Zaxira nusxa topilmadi: ${source}`)
  return file
}

/** Keeps the current database before it is replaced. Works even if it is damaged. */
function keepCurrent(dbPath, backupDir, stamp) {
  const target = path.join(backupDir, `pre-restore-${stamp}.db`)
  try {
    snapshot(dbPath, target)
    return target
  } catch {
    // A damaged database cannot be vacuumed: keep its raw files instead. SQLite finds
    // the -wal file by name, so opening the copy later still sees the latest changes.
    const raw = path.join(backupDir, `pre-restore-${stamp}-raw.db`)
    copyFileSync(dbPath, raw)
    restrict(raw)
    if (existsSync(`${dbPath}-wal`)) {
      copyFileSync(`${dbPath}-wal`, `${raw}-wal`)
      restrict(`${raw}-wal`)
    }
    return raw
  }
}

/**
 * Replaces the database with a backup and brings back missing images.
 * The server must be stopped. The current database is kept as pre-restore-*.db.
 */
export function restoreBackup({ dbPath, backupDir, uploadDir, source, timeZone = 'Asia/Tashkent', at = new Date() }) {
  const file = resolveBackupFile(backupDir, source)
  mkdirSync(path.dirname(dbPath), { recursive: true })
  mkdirSync(backupDir, { recursive: true, mode: 0o700 })

  // The chosen file is checked on a copy, so the backup itself is never modified.
  const temp = `${dbPath}.restore.tmp`
  rmSync(temp, { force: true })
  copyFileSync(file, temp)
  let version
  try {
    version = verifyCopy(temp)
  } catch (error) {
    rmSync(temp, { force: true })
    throw error
  }

  const previous = existsSync(dbPath) ? keepCurrent(dbPath, backupDir, timestamp(timeZone, at)) : null
  // The old -wal and -shm files belong to the old database: applied to the restored
  // one they would corrupt it.
  for (const suffix of ['-wal', '-shm']) rmSync(`${dbPath}${suffix}`, { force: true })
  renameSync(temp, dbPath)
  restrict(dbPath)

  const images = mirrorUploads(path.join(backupDir, MIRROR_DIR), uploadDir)
  return { file, version, previous, images }
}
