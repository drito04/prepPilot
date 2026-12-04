CREATE TABLE exam_coding_problems (
    exam_id UUID NOT NULL,
    problem_id UUID NOT NULL REFERENCES coding_problems(id),
    max_marks INTEGER NOT NULL CHECK (max_marks > 0),
    PRIMARY KEY (exam_id, problem_id)
);

ALTER TABLE code_submissions ADD COLUMN attempt_id UUID,
    ADD COLUMN max_marks INTEGER CHECK (max_marks > 0),
    ADD COLUMN awarded_marks NUMERIC GENERATED ALWAYS AS
        (round(max_marks::numeric * tests_passed / nullif(tests_total, 0), 2)) STORED,
    ADD CONSTRAINT coding_exam_marks_context CHECK (
        (attempt_id IS NULL AND max_marks IS NULL) OR
        (attempt_id IS NOT NULL AND max_marks IS NOT NULL AND tests_total > 0));
CREATE INDEX idx_code_attempt_problem ON code_submissions(attempt_id, problem_id) WHERE attempt_id IS NOT NULL;

CREATE VIEW coding_attempt_best_marks AS
SELECT attempt_id, problem_id, max(awarded_marks) AS awarded_marks
FROM code_submissions WHERE attempt_id IS NOT NULL GROUP BY attempt_id, problem_id;
