CREATE TABLE assessment_tab_switches (
    attempt_id UUID NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
    event_id UUID NOT NULL,
    section VARCHAR(16) NOT NULL CHECK (section IN ('APTITUDE', 'CODING')),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (attempt_id, event_id)
);

ALTER TABLE exam_attempts ADD COLUMN integrity_deduction NUMERIC(8,2) NOT NULL DEFAULT 0
    CHECK (integrity_deduction >= 0);
