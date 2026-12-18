-- Stage-1 schema, kept exactly as it was so existing databases upgrade cleanly.
-- Later migrations evolve this table; never edit this file.
CREATE TABLE IF NOT EXISTS applications(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, course TEXT NOT NULL, note TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','review','accepted','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_app_phone ON applications(phone, created_at);
