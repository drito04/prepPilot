ALTER TABLE exam_coding_problems ADD FOREIGN KEY (exam_id) REFERENCES exams(id);
ALTER TABLE code_submissions ADD FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id);
ALTER TABLE exam_attempts ALTER COLUMN score TYPE numeric USING score::numeric;
