-- Read-only snapshot: execute against the application DB, not the test DB.
BEGIN TRANSACTION READ ONLY;
SELECT p.id, p.title, t.name AS topic, p.difficulty, p.active,
       p.created_by, u.role AS author_role, p.created_at, p.updated_at,
       p.time_limit_ms, p.memory_limit_mb,
       (SELECT count(*) FROM test_cases c WHERE c.problem_id = p.id AND NOT c.is_hidden) AS samples,
       (SELECT count(*) FROM test_cases c WHERE c.problem_id = p.id AND c.is_hidden) AS hidden_tests,
       (SELECT count(*) FROM code_submissions s WHERE s.problem_id = p.id) AS submissions
FROM coding_problems p
JOIN topics t ON t.id = p.topic_id
LEFT JOIN app_users u ON u.id = p.created_by
ORDER BY t.name, p.title, p.id;

SELECT id, name, category FROM topics WHERE category = 'CODING' ORDER BY name;
COMMIT;
