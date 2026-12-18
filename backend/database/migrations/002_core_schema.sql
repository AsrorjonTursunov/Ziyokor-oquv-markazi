-- Core schema of the ZIYOKOR management system (TZ §18).
--
-- Conventions
--   *_at     UTC timestamps 'YYYY-MM-DD HH:MM:SS' (CURRENT_TIMESTAMP)
--   *_date   business dates 'YYYY-MM-DD' in the centre's local time zone
--   period   billing month 'YYYY-MM'
--   money    INTEGER so'm; never floating point
--
-- Records with financial or academic history are never deleted silently:
-- foreign keys use ON DELETE RESTRICT, and the application archives instead.

-- ── Administration ──────────────────────────────────────────────────────────

CREATE TABLE admins (
  id              INTEGER PRIMARY KEY,
  username        TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(username) BETWEEN 3 AND 32),
  password_hash   TEXT    NOT NULL,
  full_name       TEXT    NOT NULL DEFAULT '' CHECK (length(full_name) <= 100),
  -- Incremented on password change: every session issued before it becomes invalid.
  session_version INTEGER NOT NULL DEFAULT 1,
  last_login_at   TEXT,
  created_at      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sessions (
  sid        TEXT    PRIMARY KEY,
  data       TEXT    NOT NULL,
  expires_at INTEGER NOT NULL -- Unix time in milliseconds
) WITHOUT ROWID;
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

CREATE TABLE settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) WITHOUT ROWID;

-- ── Academic structure ──────────────────────────────────────────────────────

CREATE TABLE courses (
  id              INTEGER PRIMARY KEY,
  name            TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name) BETWEEN 2 AND 100),
  description     TEXT    NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
  monthly_price   INTEGER NOT NULL CHECK (monthly_price >= 0),
  duration_months INTEGER CHECK (duration_months IS NULL OR duration_months BETWEEN 1 AND 120),
  status          TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  is_public       INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0, 1)),
  created_at      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE teachers (
  id             INTEGER PRIMARY KEY,
  full_name      TEXT    NOT NULL CHECK (length(full_name) BETWEEN 3 AND 100),
  phone          TEXT    CHECK (phone IS NULL OR length(phone) <= 20),
  specialization TEXT    NOT NULL DEFAULT '' CHECK (length(specialization) <= 150),
  hired_date     TEXT    CHECK (hired_date IS NULL OR (date(hired_date) IS NOT NULL AND date(hired_date) = hired_date)),
  bio            TEXT    NOT NULL DEFAULT '' CHECK (length(bio) <= 2000),
  photo_path     TEXT,
  status         TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  is_public      INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  created_at     TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_teachers_status ON teachers(status);

CREATE TABLE groups (
  id          INTEGER PRIMARY KEY,
  name        TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name) BETWEEN 1 AND 100),
  course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  teacher_id  INTEGER REFERENCES teachers(id) ON DELETE SET NULL,
  -- ISO weekdays, comma separated: 1 = Monday ... 7 = Sunday, e.g. '1,3,5'
  lesson_days TEXT    NOT NULL CHECK (lesson_days GLOB '[1-7]*' AND lesson_days NOT GLOB '*[^1-7,]*'),
  start_time  TEXT    NOT NULL CHECK (start_time GLOB '[0-2][0-9]:[0-5][0-9]' AND start_time < '24:00'),
  end_time    TEXT    NOT NULL CHECK (end_time GLOB '[0-2][0-9]:[0-5][0-9]' AND end_time < '24:00'),
  room        TEXT    NOT NULL DEFAULT '' CHECK (length(room) <= 50),
  capacity    INTEGER CHECK (capacity IS NULL OR capacity BETWEEN 1 AND 500),
  start_date  TEXT    CHECK (start_date IS NULL OR (date(start_date) IS NOT NULL AND date(start_date) = start_date)),
  status      TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'finished')),
  created_at  TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_time > start_time)
);
CREATE INDEX idx_groups_course ON groups(course_id);
CREATE INDEX idx_groups_teacher ON groups(teacher_id);
CREATE INDEX idx_groups_status ON groups(status);

CREATE TABLE students (
  id            INTEGER PRIMARY KEY,
  full_name     TEXT    NOT NULL CHECK (length(full_name) BETWEEN 3 AND 100),
  phone         TEXT    NOT NULL CHECK (length(phone) <= 20),
  parent_name   TEXT    NOT NULL DEFAULT '' CHECK (length(parent_name) <= 100),
  parent_phone  TEXT    CHECK (parent_phone IS NULL OR length(parent_phone) <= 20),
  birth_date    TEXT    CHECK (birth_date IS NULL OR (date(birth_date) IS NOT NULL AND date(birth_date) = birth_date)),
  enrolled_date TEXT    NOT NULL CHECK (date(enrolled_date) IS NOT NULL AND date(enrolled_date) = enrolled_date),
  status        TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  notes         TEXT    NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
  created_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_students_status ON students(status);
CREATE INDEX idx_students_phone ON students(phone);
CREATE INDEX idx_students_name ON students(full_name COLLATE NOCASE);

-- One row per stay of a student in a group. The monthly fee and the individual
-- discount are fixed per enrollment, so a later course price change never alters
-- what an enrolled student pays.
CREATE TABLE group_students (
  id             INTEGER PRIMARY KEY,
  group_id       INTEGER NOT NULL REFERENCES groups(id) ON DELETE RESTRICT,
  student_id     INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  joined_date    TEXT    NOT NULL CHECK (date(joined_date) IS NOT NULL AND date(joined_date) = joined_date),
  left_date      TEXT    CHECK (left_date IS NULL OR (date(left_date) IS NOT NULL AND date(left_date) = left_date)),
  monthly_fee    INTEGER NOT NULL CHECK (monthly_fee >= 0),
  discount_type  TEXT    NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'percent', 'amount')),
  discount_value INTEGER NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  created_at     TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (discount_type <> 'none' OR discount_value = 0),
  CHECK (discount_type <> 'percent' OR discount_value <= 100),
  CHECK (discount_type <> 'amount' OR discount_value <= monthly_fee),
  CHECK (left_date IS NULL OR left_date >= joined_date)
);
-- A student can be in a group only once at a time.
CREATE UNIQUE INDEX uq_group_students_active ON group_students(group_id, student_id) WHERE left_date IS NULL;
CREATE INDEX idx_group_students_student ON group_students(student_id);

-- ── Attendance (TZ §11) ─────────────────────────────────────────────────────

CREATE TABLE attendance (
  id          INTEGER PRIMARY KEY,
  group_id    INTEGER NOT NULL REFERENCES groups(id) ON DELETE RESTRICT,
  student_id  INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  lesson_date TEXT    NOT NULL CHECK (date(lesson_date) IS NOT NULL AND date(lesson_date) = lesson_date),
  status      TEXT    NOT NULL CHECK (status IN ('present', 'absent', 'late')),
  note        TEXT    NOT NULL DEFAULT '' CHECK (length(note) <= 300),
  created_at  TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- No duplicate attendance for the same student, group and day.
  UNIQUE (group_id, student_id, lesson_date)
);
CREATE INDEX idx_attendance_group_date ON attendance(group_id, lesson_date);
CREATE INDEX idx_attendance_student ON attendance(student_id, lesson_date);
CREATE INDEX idx_attendance_date ON attendance(lesson_date);

-- ── Finance (TZ §12) ────────────────────────────────────────────────────────

-- What a student owes: one charge per student, course and month, created
-- automatically. Debt = active charges - completed payments.
CREATE TABLE charges (
  id              INTEGER PRIMARY KEY,
  student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  enrollment_id   INTEGER REFERENCES group_students(id) ON DELETE SET NULL,
  course_id       INTEGER NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
  group_id        INTEGER REFERENCES groups(id) ON DELETE SET NULL,
  period          TEXT    NOT NULL CHECK (period GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]' AND substr(period, 6, 2) BETWEEN '01' AND '12'),
  base_amount     INTEGER NOT NULL CHECK (base_amount >= 0),
  discount_amount INTEGER NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  amount          INTEGER NOT NULL CHECK (amount >= 0),
  status          TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  note            TEXT    NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  created_at      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (amount = base_amount - discount_amount),
  -- A student is never charged twice for the same course in the same month
  -- (this also covers moving between two groups of one course).
  UNIQUE (student_id, course_id, period)
);
CREATE INDEX idx_charges_period ON charges(period);

CREATE TABLE payments (
  id              INTEGER PRIMARY KEY,
  student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  amount          INTEGER NOT NULL CHECK (amount > 0),
  paid_date       TEXT    NOT NULL CHECK (date(paid_date) IS NOT NULL AND date(paid_date) = paid_date),
  method          TEXT    NOT NULL CHECK (method IN ('cash', 'card', 'transfer', 'click', 'payme', 'uzum', 'other')),
  note            TEXT    NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  -- Generated by the payment form when it opens: a double click or a network
  -- retry sends the same key, and the second insert is rejected.
  idempotency_key TEXT    NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 16 AND 64),
  -- Payments are cancelled, never deleted, so the cash history stays auditable.
  status          TEXT    NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'cancelled')),
  cancelled_at    TEXT,
  cancel_reason   TEXT    NOT NULL DEFAULT '' CHECK (length(cancel_reason) <= 500),
  created_by      INTEGER REFERENCES admins(id) ON DELETE SET NULL,
  created_at      TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);
CREATE INDEX idx_payments_student ON payments(student_id, paid_date);
CREATE INDEX idx_payments_date ON payments(paid_date);

-- ── Exam results (TZ §14) ───────────────────────────────────────────────────

CREATE TABLE results (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  exam_name  TEXT    NOT NULL DEFAULT '' CHECK (length(exam_name) <= 100),
  exam_date  TEXT    NOT NULL CHECK (date(exam_date) IS NOT NULL AND date(exam_date) = exam_date),
  listening  REAL    CHECK (listening IS NULL OR listening BETWEEN 0 AND 100),
  reading    REAL    CHECK (reading IS NULL OR reading BETWEEN 0 AND 100),
  writing    REAL    CHECK (writing IS NULL OR writing BETWEEN 0 AND 100),
  speaking   REAL    CHECK (speaking IS NULL OR speaking BETWEEN 0 AND 100),
  overall    REAL    CHECK (overall IS NULL OR overall BETWEEN 0 AND 100),
  cefr_level TEXT    CHECK (cefr_level IS NULL OR cefr_level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  note       TEXT    NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  -- Shown on the public website only when explicitly published.
  is_public  INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  created_at TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_results_student ON results(student_id, exam_date);

-- ── Notifications (TZ §16) ──────────────────────────────────────────────────

CREATE TABLE notifications (
  id         INTEGER PRIMARY KEY,
  type       TEXT    NOT NULL CHECK (type IN ('application', 'payment_due', 'debt', 'new_student', 'system')),
  priority   TEXT    NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'high')),
  title      TEXT    NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  message    TEXT    NOT NULL DEFAULT '' CHECK (length(message) <= 1000),
  link       TEXT, -- admin panel path, e.g. /admin/applications?id=5
  -- Automatic notifications carry a key so the same event is reported only once.
  dedupe_key TEXT    UNIQUE,
  is_read    INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  read_at    TEXT,
  created_at TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_notifications_unread ON notifications(is_read, created_at);

-- ── Public website content managed from the admin panel ─────────────────────

CREATE TABLE testimonials (
  id           INTEGER PRIMARY KEY,
  author_name  TEXT    NOT NULL CHECK (length(author_name) BETWEEN 2 AND 100),
  author_role  TEXT    NOT NULL DEFAULT '' CHECK (length(author_role) <= 100),
  text         TEXT    NOT NULL CHECK (length(text) BETWEEN 10 AND 1000),
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ── Applications: evolve the stage-1 table without losing rows ──────────────

-- course_name keeps exactly what the visitor chose (including "Boshqa");
-- course_id links it to a real course when one matches.
ALTER TABLE applications RENAME COLUMN course TO course_name;
ALTER TABLE applications ADD COLUMN course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL;
ALTER TABLE applications ADD COLUMN student_id INTEGER REFERENCES students(id) ON DELETE SET NULL;
ALTER TABLE applications ADD COLUMN admin_note TEXT NOT NULL DEFAULT '';
ALTER TABLE applications ADD COLUMN updated_at TEXT;
CREATE INDEX idx_applications_status ON applications(status, created_at);

-- ── Settings: only facts already given in TZ.md and the stage-1 site ────────
-- Contact details stay empty until the administrator enters the real ones.

INSERT INTO settings (key, value) VALUES
  ('center_name',   'ZIYOKOR'),
  ('slogan',        'ILM OL. O‘ZGAR. O‘ZGARTIR.'),
  ('hero_text',     'Kelajagingiz sari ishonchli qadamni Ziyokor bilan boshlang.'),
  ('about_text',    'Ziyokor — ilm olib, o‘zgarishni istaganlar uchun o‘quv markazi.'),
  ('phone',         ''),
  ('address',       ''),
  ('working_hours', ''),
  ('email',         ''),
  ('telegram',      ''),
  ('instagram',     ''),
  ('map_url',       ''),
  ('logo_path',     '');
