-- Run explicitly against the local development database after Flyway V6.
BEGIN;

INSERT INTO questions (id, topic_id, statement, difficulty)
SELECT seed.id::uuid, topics.id, seed.statement, 'EASY'
FROM (VALUES
    ('a1000000-0000-4000-8000-000000000001', 'Percentages', 'What is 25% of 80?'),
    ('a1000000-0000-4000-8000-000000000002', 'Series and Patterns', 'What comes next: 2, 4, 8, 16?'),
    ('a1000000-0000-4000-8000-000000000003', 'Synonyms and Antonyms', 'Which word is closest in meaning to rapid?')
) AS seed(id, topic_name, statement)
JOIN topics ON topics.name = seed.topic_name
ON CONFLICT (id) DO NOTHING;

INSERT INTO question_options (question_id, sort_order, body, is_correct)
VALUES
    ('a1000000-0000-4000-8000-000000000001', 1, '15', FALSE),
    ('a1000000-0000-4000-8000-000000000001', 2, '20', TRUE),
    ('a1000000-0000-4000-8000-000000000001', 3, '25', FALSE),
    ('a1000000-0000-4000-8000-000000000002', 1, '32', TRUE),
    ('a1000000-0000-4000-8000-000000000002', 2, '24', FALSE),
    ('a1000000-0000-4000-8000-000000000002', 3, '30', FALSE),
    ('a1000000-0000-4000-8000-000000000003', 1, 'Quiet', FALSE),
    ('a1000000-0000-4000-8000-000000000003', 2, 'Careful', FALSE),
    ('a1000000-0000-4000-8000-000000000003', 3, 'Swift', TRUE)
ON CONFLICT (question_id, sort_order) DO NOTHING;

INSERT INTO exams (id, title, duration_seconds, published)
VALUES ('a2000000-0000-4000-8000-000000000001', 'Demo Aptitude Test', 300, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO exam_questions (exam_id, question_id, sort_order)
VALUES
    ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 1),
    ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 2),
    ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000003', 3)
ON CONFLICT (exam_id, question_id) DO NOTHING;

COMMIT;
