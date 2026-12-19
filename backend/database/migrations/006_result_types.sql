-- Results are not only CEFR: the owner asked (2026-12-19) for national certificates
-- (Milliy sertifikat) too. Each result gets a type; the national certificate adds a
-- subject and its grade (A+ … C). The subject can also name the language of a CEFR exam.
ALTER TABLE results ADD COLUMN exam_type TEXT NOT NULL DEFAULT 'other'
  CHECK (exam_type IN ('cefr', 'ielts', 'milliy', 'other'));
ALTER TABLE results ADD COLUMN subject TEXT NOT NULL DEFAULT '' CHECK (length(subject) <= 80);
ALTER TABLE results ADD COLUMN grade TEXT
  CHECK (grade IS NULL OR grade IN ('A+', 'A', 'B+', 'B', 'C+', 'C'));

-- Existing results get the type their name or CEFR level shows; the rest stay "other".
UPDATE results SET exam_type = 'ielts' WHERE exam_name LIKE '%IELTS%';
UPDATE results SET exam_type = 'cefr'
  WHERE exam_type = 'other' AND (cefr_level IS NOT NULL OR exam_name LIKE '%CEFR%' OR exam_name LIKE '%multilevel%');
UPDATE results SET exam_type = 'milliy' WHERE exam_type = 'other' AND exam_name LIKE '%milliy%';

CREATE INDEX idx_results_type ON results(exam_type, exam_date);
