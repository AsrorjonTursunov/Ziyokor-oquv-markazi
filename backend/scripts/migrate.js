// Applies pending database migrations without starting the server.
// The server also runs them automatically on startup.
// Usage:  npm run migrate
import { loadConfig } from '../config/env.js'
import { openDatabase } from '../database/db.js'
import { runMigrations } from '../database/migrate.js'

const config = loadConfig()
const db = openDatabase(config.dbPath)
try {
  const applied = runMigrations(db, { backupDir: config.backupDir, log: (m) => console.log(m) })
  const current = db.prepare('SELECT MAX(version) FROM schema_migrations').pluck().get()
  console.log(applied.length ? `${applied.length} ta migratsiya bajarildi.` : 'Yangi migratsiya yo‘q.', `Joriy versiya: ${current}`)
} finally {
  db.close()
}
