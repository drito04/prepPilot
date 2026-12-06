ALTER TABLE student_profiles
    ADD COLUMN roll_number VARCHAR(64),
    ADD COLUMN tenth_marks NUMERIC(5,2) CHECK (tenth_marks BETWEEN 0 AND 100),
    ADD COLUMN twelfth_marks NUMERIC(5,2) CHECK (twelfth_marks BETWEEN 0 AND 100),
    ADD COLUMN resume_pdf BYTEA,
    ADD COLUMN photo BYTEA,
    ADD COLUMN photo_type VARCHAR(20);

ALTER TABLE exams ADD COLUMN assigned_only BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE exam_student_assignments (
    exam_id UUID NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES app_users(id) ON DELETE SET NULL,
    PRIMARY KEY (exam_id, student_id)
);
CREATE INDEX ix_exam_assignments_student ON exam_student_assignments(student_id, exam_id);

CREATE VIEW completed_student_profiles AS
SELECT user_id FROM student_profiles
WHERE nullif(btrim(branch), '') IS NOT NULL AND cgpa IS NOT NULL
  AND roll_number IS NOT NULL AND tenth_marks IS NOT NULL AND twelfth_marks IS NOT NULL
  AND resume_pdf IS NOT NULL AND photo IS NOT NULL;

