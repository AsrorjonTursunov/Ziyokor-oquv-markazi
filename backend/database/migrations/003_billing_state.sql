-- Internal state of background jobs (not shown in the settings page).
CREATE TABLE app_state (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) WITHOUT ROWID;

-- Group member lists and enrollment history.
CREATE INDEX idx_group_students_group ON group_students(group_id, left_date);
-- Recalculating the charges of one enrollment.
CREATE INDEX idx_charges_enrollment ON charges(enrollment_id, period);
-- Payment and debt lists per student.
CREATE INDEX idx_charges_student ON charges(student_id, status);
