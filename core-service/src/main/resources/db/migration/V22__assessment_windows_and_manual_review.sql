ALTER TABLE exams ADD COLUMN closes_at TIMESTAMPTZ;
ALTER TABLE exams ADD CONSTRAINT ck_exam_window CHECK (
    closes_at IS NULL OR (scheduled_at IS NOT NULL AND closes_at > scheduled_at)
);
ALTER TABLE exam_attempts ADD COLUMN marks_released_at TIMESTAMPTZ;
ALTER TABLE coding_problems ADD COLUMN json_io BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE assessment_coding_reviews (
    attempt_id UUID NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
    problem_id UUID NOT NULL REFERENCES coding_problems(id),
    marks NUMERIC(7,2) NOT NULL CHECK (marks >= 0),
    feedback TEXT,
    reviewed_by UUID REFERENCES app_users(id) ON DELETE SET NULL,
    PRIMARY KEY (attempt_id, problem_id)
);
