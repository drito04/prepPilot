ALTER TABLE exams ADD COLUMN scheduled_at TIMESTAMPTZ;
ALTER TABLE exam_student_assignments ADD COLUMN notification_read_at TIMESTAMPTZ;
