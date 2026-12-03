CREATE TABLE code_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    problem_id UUID NOT NULL REFERENCES coding_problems(id),
    language TEXT NOT NULL,
    source_code TEXT NOT NULL,
    verdict TEXT NOT NULL,
    tests_passed INTEGER NOT NULL,
    tests_total INTEGER NOT NULL CHECK (tests_passed BETWEEN 0 AND tests_total),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_submissions_student_problem ON code_submissions(user_id, problem_id, created_at DESC);

INSERT INTO topics(name, category) VALUES ('Basic Arithmetic', 'CODING') ON CONFLICT DO NOTHING;
INSERT INTO coding_problems(id, topic_id, title, statement, constraints_text, difficulty)
VALUES ('65648a47-b246-431e-9235-fddd6946e982',
        (SELECT id FROM topics WHERE lower(name) = 'basic arithmetic'),
        'Sum of Two Integers', 'Read two space-separated integers from one line and print their sum.',
        'Each integer is between -1000000 and 1000000.', 'EASY');

INSERT INTO test_cases(problem_id, sort_order, input_data, expected_output, is_hidden) VALUES
    ('65648a47-b246-431e-9235-fddd6946e982', 1, E'2 3\n', '5', false),
    ('65648a47-b246-431e-9235-fddd6946e982', 2, E'-7 2\n', '-5', true),
    ('65648a47-b246-431e-9235-fddd6946e982', 3, E'0 0\n', '0', true);
