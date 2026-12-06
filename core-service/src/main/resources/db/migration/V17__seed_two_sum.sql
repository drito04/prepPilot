INSERT INTO coding_problems (id, topic_id, title, difficulty, statement, constraints_text, visibility)
SELECT 'b1700000-0000-4000-8000-000000000001'::uuid, id, 'Two Sum', 'EASY',
       E'Given an array of integers and a target, find two distinct positions whose values add up to the target. Print their zero-based indices in increasing order.\n\nThe first line contains n and the target. The second line contains n integers. Every input has exactly one valid pair.',
       '2 ≤ n ≤ 100000. Each integer and the target are between −10⁹ and 10⁹.',
       'PRACTICE'
FROM topics
WHERE name = 'Hash Maps' AND category = 'CODING';

INSERT INTO test_cases (problem_id, sort_order, input_data, expected_output, is_hidden) VALUES
    ('b1700000-0000-4000-8000-000000000001', 1, E'5 9\n4 13 7 5 1\n', '0 3', false),
    ('b1700000-0000-4000-8000-000000000001', 2, E'4 0\n-6 2 10 6\n', '0 3', false),
    ('b1700000-0000-4000-8000-000000000001', 3, E'2 12\n6 6\n', '0 1', true),
    ('b1700000-0000-4000-8000-000000000001', 4, E'5 -11\n4 -8 4 -3 20\n', '1 3', true),
    ('b1700000-0000-4000-8000-000000000001', 5, E'5 20\n0 7 9 13 18\n', '1 3', true),
    ('b1700000-0000-4000-8000-000000000001', 6, E'3 1000000000\n999999998 -7 2\n', '0 2', true);
