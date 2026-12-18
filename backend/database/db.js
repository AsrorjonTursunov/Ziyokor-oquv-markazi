import Database from 'better-sqlite3'
import { fileURLToPath } from 'url'
const db = new Database(fileURLToPath(new URL('./ziyokor.db', import.meta.url)))
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')
db.exec(`CREATE TABLE IF NOT EXISTS applications(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, course TEXT NOT NULL, note TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','review','accepted','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_app_phone ON applications(phone, created_at);`)
export default db
