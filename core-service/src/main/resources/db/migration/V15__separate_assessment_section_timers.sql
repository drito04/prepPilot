ALTER TABLE exams
    ADD COLUMN coding_duration_seconds INTEGER NOT NULL DEFAULT 1800 CHECK (coding_duration_seconds > 0);

ALTER TABLE exam_attempts
    ADD COLUMN aptitude_finished_at TIMESTAMPTZ,
    ADD COLUMN coding_expires_at TIMESTAMPTZ,
    ADD CONSTRAINT ck_coding_phase_dates CHECK (
        coding_expires_at IS NULL OR
        (aptitude_finished_at IS NOT NULL AND coding_expires_at > aptitude_finished_at)
    );

