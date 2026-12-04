CREATE TABLE exams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    duration_seconds INTEGER NOT NULL CHECK (duration_seconds > 0),
    published BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE exam_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES exams(id),
    question_id UUID NOT NULL REFERENCES questions(id),
    sort_order INTEGER NOT NULL CHECK (sort_order > 0),
    UNIQUE (exam_id, question_id),
    UNIQUE (exam_id, sort_order)
);

CREATE TABLE exam_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES exams(id),
    student_id UUID NOT NULL REFERENCES app_users(id),
    started_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL CHECK (expires_at > started_at),
    finalized_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
    score INTEGER CHECK (score >= 0),
    UNIQUE (exam_id, student_id),
    CHECK (
        (status = 'IN_PROGRESS' AND finalized_at IS NULL AND score IS NULL)
        OR (status IN ('SUBMITTED', 'EXPIRED') AND finalized_at IS NOT NULL AND score IS NOT NULL)
    )
);

ALTER TABLE question_options
    ADD CONSTRAINT uq_question_options_question_id_id UNIQUE (question_id, id);

CREATE TABLE attempt_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id UUID NOT NULL REFERENCES exam_attempts(id),
    question_id UUID NOT NULL,
    selected_option_id UUID NOT NULL,
    UNIQUE (attempt_id, question_id),
    FOREIGN KEY (question_id, selected_option_id) REFERENCES question_options(question_id, id)
);
