import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import Database from 'better-sqlite3'
import { openDatabase } from '../database/db.js'
import { listMigrations, runMigrations } from '../database/migrate.js'

const TZ_TABLES = [
  'admins', 'students', 'teachers', 'courses', 'groups', 'group_students', 'attendance',
  'payments', 'applications', 'results', 'notifications', 'settings',
]

const tables = (db) =>
  db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").pluck().all()

test('fresh database gets every table required by TZ §18, and re-running is a no-op', () => {
  const db = openDatabase(':memory:')
  // Every migration file runs once, in order.
  assert.deepEqual(runMigrations(db).map((m) => m.version), listMigrations().map((m) => m.version))
  assert.ok(tables(db).includes('app_state'))
  for (const table of TZ_TABLES) assert.ok(tables(db).includes(table), `missing table ${table}`)
  assert.equal(runMigrations(db).length, 0)
  assert.equal(db.pragma('foreign_keys', { simple: true }), 1)
  db.close()
})

test('stage-1 database is upgraded without losing applications, with a backup first', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'ziyokor-mig-'))
  try {
    const file = path.join(dir, 'legacy.db')
    // Exactly the stage-1 schema and data shape.
    const legacy = new Database(file)
    legacy.exec(`CREATE TABLE applications(
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, course TEXT NOT NULL, note TEXT,
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','review','accepted','rejected')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);`)
    legacy.prepare('INSERT INTO applications(name, phone, course, note) VALUES (?, ?, ?, ?)').run('Ali Valiyev', '+998901112233', 'Ingliz tili (CEFR)', 'eslatma')
    legacy.close()

    const db = openDatabase(file)
    runMigrations(db, { backupDir: path.join(dir, 'backups') })
    const row = db.prepare('SELECT * FROM applications').get()
    assert.equal(row.name, 'Ali Valiyev')
    assert.equal(row.course_name, 'Ingliz tili (CEFR)')
    assert.equal(row.note, 'eslatma')
    assert.equal(row.course_id, null)
    db.close()

    const backups = readdirSync(path.join(dir, 'backups'))
    assert.equal(backups.length, 1)
    const copy = new Database(path.join(dir, 'backups', backups[0]), { readonly: true })
    assert.equal(copy.prepare('SELECT course FROM applications').pluck().get(), 'Ingliz tili (CEFR)')
    copy.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('existing results get their exam type from their name or CEFR level (migration 006)', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'ziyokor-mig-'))
  try {
    // A database as it was before 006: migrations 001–005 only.
    for (const m of listMigrations().filter((m) => m.version <= 5)) copyFileSync(m.file, path.join(dir, path.basename(m.file)))
    const db = openDatabase(':memory:')
    runMigrations(db, { dir })
    db.exec(`
      INSERT INTO students (id, full_name, phone, enrolled_date) VALUES (1, 'Ali Valiyev', '+998901112233', '2026-12-01');
      INSERT INTO results (student_id, exam_name, exam_date, overall, cefr_level) VALUES
        (1, 'CEFR Multilevel', '2026-12-01', 57, 'B2'),
        (1, 'IELTS', '2026-12-02', 6.5, 'B2'),
        (1, 'Ichki imtihon', '2026-12-03', 40, 'B1'),
        (1, 'Milliy sertifikat', '2026-12-04', 61, NULL),
        (1, 'Olimpiada', '2026-12-05', 90, NULL);
    `)
    assert.deepEqual(runMigrations(db).map((m) => m.version), [6])
    assert.deepEqual(db.prepare('SELECT exam_type FROM results ORDER BY exam_date').pluck().all(), ['cefr', 'ielts', 'cefr', 'milliy', 'other'])
    assert.throws(() => db.exec("UPDATE results SET grade = 'D' WHERE id = 1"), /CHECK/)
    assert.throws(() => db.exec("UPDATE results SET exam_type = 'toefl' WHERE id = 1"), /CHECK/)
    db.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('database constraints enforce the business rules', () => {
  const db = openDatabase(':memory:')
  runMigrations(db)
  db.exec(`
    INSERT INTO courses (id, name, monthly_price) VALUES (1, 'Ingliz tili', 500000);
    INSERT INTO groups (id, name, course_id, lesson_days, start_time, end_time) VALUES (1, 'IELTS-1', 1, '1,3,5', '14:00', '15:30');
    INSERT INTO students (id, full_name, phone, enrolled_date) VALUES (1, 'Ali Valiyev', '+998901112233', '2026-12-01');
    INSERT INTO attendance (group_id, student_id, lesson_date, status) VALUES (1, 1, '2026-12-14', 'present');
    INSERT INTO payments (student_id, amount, paid_date, method, idempotency_key) VALUES (1, 100000, '2026-12-14', 'cash', 'key-0000000000000001');
  `)
  const fails = (sql, pattern) => assert.throws(() => db.exec(sql), pattern)

  // TZ §11: no duplicate attendance for one group, student and date.
  fails("INSERT INTO attendance (group_id, student_id, lesson_date, status) VALUES (1, 1, '2026-12-14', 'late')", /UNIQUE/)
  // TZ §12: the same payment cannot be recorded twice.
  fails("INSERT INTO payments (student_id, amount, paid_date, method, idempotency_key) VALUES (1, 100000, '2026-12-14', 'cash', 'key-0000000000000001')", /UNIQUE/)
  fails("INSERT INTO payments (student_id, amount, paid_date, method, idempotency_key) VALUES (1, 0, '2026-12-14', 'cash', 'key-0000000000000002')", /CHECK/)
  // Real calendar dates only.
  fails("INSERT INTO students (full_name, phone, enrolled_date) VALUES ('Vali Aliyev', '+998901112234', '2026-02-30')", /CHECK/)
  fails("INSERT INTO groups (name, course_id, lesson_days, start_time, end_time) VALUES ('X', 1, '1,8', '14:00', '15:00')", /CHECK/)
  fails("INSERT INTO groups (name, course_id, lesson_days, start_time, end_time) VALUES ('Y', 1, '2', '15:00', '14:00')", /CHECK/)
  // One charge per student, course and month.
  db.exec("INSERT INTO charges (student_id, course_id, period, base_amount, amount) VALUES (1, 1, '2026-12', 500000, 500000)")
  fails("INSERT INTO charges (student_id, course_id, period, base_amount, amount) VALUES (1, 1, '2026-12', 500000, 500000)", /UNIQUE/)
  fails("INSERT INTO charges (student_id, course_id, period, base_amount, discount_amount, amount) VALUES (1, 1, '2027-01', 500000, 100000, 500000)", /CHECK/)
  // Records with financial history cannot be deleted.
  fails('DELETE FROM students WHERE id = 1', /FOREIGN KEY/)
  fails('DELETE FROM courses WHERE id = 1', /FOREIGN KEY/)
  // A student can be in the same group only once at a time.
  db.exec("INSERT INTO group_students (group_id, student_id, joined_date, monthly_fee) VALUES (1, 1, '2026-12-01', 500000)")
  fails("INSERT INTO group_students (group_id, student_id, joined_date, monthly_fee) VALUES (1, 1, '2026-12-05', 500000)", /UNIQUE/)
  fails("UPDATE group_students SET discount_type = 'percent', discount_value = 120", /CHECK/)
  db.close()
})
