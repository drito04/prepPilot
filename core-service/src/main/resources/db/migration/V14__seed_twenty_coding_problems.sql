INSERT INTO coding_problems (id,topic_id,title,difficulty,statement,constraints_text,visibility)
SELECT seed.id,topics.id,seed.title,seed.difficulty,seed.statement,seed.constraints,'BOTH'
FROM (VALUES
    ('b1400000-0000-4000-8000-000000000001'::uuid, 'Arrays', 'Array sum', 'EASY', 'Read n followed by n integers. Print their sum.', '1 ≤ n ≤ 1000, |aᵢ| ≤ 10⁶.'),
    ('b1400000-0000-4000-8000-000000000002'::uuid, 'Arrays', 'Largest element', 'EASY', 'Read n followed by n integers. Print the largest integer.', '1 ≤ n ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000003'::uuid, 'Arrays', 'Count even elements', 'EASY', 'Read n followed by n integers. Print how many are even.', '1 ≤ n ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000004'::uuid, 'Arrays', 'Second distinct largest', 'MEDIUM', 'Read n followed by n integers. Print the second largest distinct value, or NONE if it does not exist.', '1 ≤ n ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000005'::uuid, 'Arrays', 'Maximum subarray sum', 'MEDIUM', 'Read n followed by n integers. Print the largest sum of a nonempty contiguous subarray.', '1 ≤ n ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000006'::uuid, 'Strings', 'Reverse a word', 'EASY', 'Read one lowercase word and print its characters in reverse order.', 'The word contains 1–1000 letters.'),
    ('b1400000-0000-4000-8000-000000000007'::uuid, 'Strings', 'Palindrome word', 'EASY', 'Read one lowercase word. Print YES if it is a palindrome and NO otherwise.', 'The word contains 1–1000 letters.'),
    ('b1400000-0000-4000-8000-000000000008'::uuid, 'Strings', 'Count vowels', 'EASY', 'Read one lowercase word. Print how many characters are a, e, i, o, or u.', 'The word contains 1–1000 letters.'),
    ('b1400000-0000-4000-8000-000000000009'::uuid, 'Strings', 'Anagram check', 'EASY', 'Read two lowercase words. Print YES if they have the same letter counts and NO otherwise.', 'Each word contains 1–1000 letters.'),
    ('b1400000-0000-4000-8000-000000000010'::uuid, 'Hash Maps', 'First unique character', 'MEDIUM', 'Read one lowercase word. Print its first character with frequency one, or NONE if every character repeats.', 'The word contains 1–1000 letters.'),
    ('b1400000-0000-4000-8000-000000000011'::uuid, 'Hash Maps', 'Pair with target sum', 'MEDIUM', 'Read n and target, then n integers. Print YES if two distinct positions sum to target, otherwise print NO.', '1 ≤ n ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000012'::uuid, 'Hash Maps', 'Count distinct values', 'EASY', 'Read n followed by n integers. Print the number of distinct values.', '1 ≤ n ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000013'::uuid, 'Sorting and Searching', 'First position of target', 'MEDIUM', 'Read n and target, then n integers in nondecreasing order. Print the zero-based index of the first target or -1.', '1 ≤ n ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000014'::uuid, 'Sorting and Searching', 'Sort integer list', 'EASY', 'Read n followed by n integers. Print the values in nondecreasing order, separated by spaces.', '1 ≤ n ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000015'::uuid, 'Sorting and Searching', 'Merge sorted arrays', 'MEDIUM', 'Read n and m, then two sorted integer lists of those lengths. Print the merged sorted list separated by spaces.', '1 ≤ n,m ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000016'::uuid, 'Recursion', 'Factorial', 'EASY', 'Read an integer n and print n factorial.', '0 ≤ n ≤ 18.'),
    ('b1400000-0000-4000-8000-000000000017'::uuid, 'Recursion', 'Greatest common divisor', 'EASY', 'Read two positive integers and output their greatest common divisor.', '1 ≤ a,b ≤ 10⁹.'),
    ('b1400000-0000-4000-8000-000000000018'::uuid, 'Dynamic Programming', 'Climbing steps', 'MEDIUM', 'Read n. Print the number of ways to climb n steps using moves of 1 or 2 steps. There is one way to climb zero steps.', '0 ≤ n ≤ 40.'),
    ('b1400000-0000-4000-8000-000000000019'::uuid, 'Dynamic Programming', 'Minimum coin count', 'MEDIUM', 'Read n and target followed by n positive coin values. Print the fewest coins that sum to target, or -1 if impossible. Each value can be used repeatedly.', '1 ≤ n ≤ 30, 0 ≤ target ≤ 1000.'),
    ('b1400000-0000-4000-8000-000000000020'::uuid, 'Dynamic Programming', 'Longest increasing subsequence', 'HARD', 'Read n followed by n integers. Print the length of the longest strictly increasing subsequence.', '1 ≤ n ≤ 1000.')
) AS seed(id,topic,title,difficulty,statement,constraints)
JOIN topics ON topics.name=seed.topic AND topics.category='CODING';

INSERT INTO test_cases (problem_id,sort_order,input_data,expected_output,is_hidden) VALUES
    ('b1400000-0000-4000-8000-000000000001', 1, '4
1 2 3 4', '10', false),
    ('b1400000-0000-4000-8000-000000000001', 2, '3
-3 0 2', '-1', true),
    ('b1400000-0000-4000-8000-000000000001', 3, '1
-9', '-9', true),
    ('b1400000-0000-4000-8000-000000000002', 1, '4
1 8 3 -4', '8', false),
    ('b1400000-0000-4000-8000-000000000002', 2, '3
-3 -9 -2', '-2', true),
    ('b1400000-0000-4000-8000-000000000002', 3, '1
7', '7', true),
    ('b1400000-0000-4000-8000-000000000003', 1, '4
0 1 2 3', '2', false),
    ('b1400000-0000-4000-8000-000000000003', 2, '4
-2 4 9 11', '2', true),
    ('b1400000-0000-4000-8000-000000000003', 3, '1
7', '0', true),
    ('b1400000-0000-4000-8000-000000000004', 1, '5
1 9 9 4 2', '4', false),
    ('b1400000-0000-4000-8000-000000000004', 2, '3
5 5 5', 'NONE', true),
    ('b1400000-0000-4000-8000-000000000004', 3, '2
-1 -5', '-5', true),
    ('b1400000-0000-4000-8000-000000000005', 1, '5
-1 3 -2 5 -9', '6', false),
    ('b1400000-0000-4000-8000-000000000005', 2, '4
-4 -2 -10 -8', '-2', true),
    ('b1400000-0000-4000-8000-000000000005', 3, '1
8', '8', true),
    ('b1400000-0000-4000-8000-000000000006', 1, 'pilot', 'tolip', false),
    ('b1400000-0000-4000-8000-000000000006', 2, 'abc', 'cba', true),
    ('b1400000-0000-4000-8000-000000000006', 3, 'x', 'x', true),
    ('b1400000-0000-4000-8000-000000000007', 1, 'level', 'YES', false),
    ('b1400000-0000-4000-8000-000000000007', 2, 'plane', 'NO', true),
    ('b1400000-0000-4000-8000-000000000007', 3, 'z', 'YES', true),
    ('b1400000-0000-4000-8000-000000000008', 1, 'education', '5', false),
    ('b1400000-0000-4000-8000-000000000008', 2, 'rhythm', '0', true),
    ('b1400000-0000-4000-8000-000000000008', 3, 'aaaa', '4', true),
    ('b1400000-0000-4000-8000-000000000009', 1, 'listen silent', 'YES', false),
    ('b1400000-0000-4000-8000-000000000009', 2, 'aab abb', 'NO', true),
    ('b1400000-0000-4000-8000-000000000009', 3, 'abc bc', 'NO', true),
    ('b1400000-0000-4000-8000-000000000010', 1, 'swiss', 'w', false),
    ('b1400000-0000-4000-8000-000000000010', 2, 'aabb', 'NONE', true),
    ('b1400000-0000-4000-8000-000000000010', 3, 'aabcd', 'b', true),
    ('b1400000-0000-4000-8000-000000000011', 1, '4 7
2 5 1 9', 'YES', false),
    ('b1400000-0000-4000-8000-000000000011', 2, '2 10
5 5', 'YES', true),
    ('b1400000-0000-4000-8000-000000000011', 3, '3 10
5 1 2', 'NO', true),
    ('b1400000-0000-4000-8000-000000000012', 1, '5
1 2 1 3 2', '3', false),
    ('b1400000-0000-4000-8000-000000000012', 2, '4
-1 -1 0 0', '2', true),
    ('b1400000-0000-4000-8000-000000000012', 3, '1
8', '1', true),
    ('b1400000-0000-4000-8000-000000000013', 1, '5 2
1 2 2 2 7', '1', false),
    ('b1400000-0000-4000-8000-000000000013', 2, '3 8
1 3 9', '-1', true),
    ('b1400000-0000-4000-8000-000000000013', 3, '1 5
5', '0', true),
    ('b1400000-0000-4000-8000-000000000014', 1, '4
3 1 2 1', '1 1 2 3', false),
    ('b1400000-0000-4000-8000-000000000014', 2, '3
-1 -9 0', '-9 -1 0', true),
    ('b1400000-0000-4000-8000-000000000014', 3, '1
42', '42', true),
    ('b1400000-0000-4000-8000-000000000015', 1, '3 2
1 4 8
2 7', '1 2 4 7 8', false),
    ('b1400000-0000-4000-8000-000000000015', 2, '2 3
0 0
-1 0 2', '-1 0 0 0 2', true),
    ('b1400000-0000-4000-8000-000000000015', 3, '1 1
9
2', '2 9', true),
    ('b1400000-0000-4000-8000-000000000016', 1, '5', '120', false),
    ('b1400000-0000-4000-8000-000000000016', 2, '0', '1', true),
    ('b1400000-0000-4000-8000-000000000016', 3, '10', '3628800', true),
    ('b1400000-0000-4000-8000-000000000017', 1, '48 18', '6', false),
    ('b1400000-0000-4000-8000-000000000017', 2, '13 17', '1', true),
    ('b1400000-0000-4000-8000-000000000017', 3, '100 25', '25', true),
    ('b1400000-0000-4000-8000-000000000018', 1, '4', '5', false),
    ('b1400000-0000-4000-8000-000000000018', 2, '0', '1', true),
    ('b1400000-0000-4000-8000-000000000018', 3, '10', '89', true),
    ('b1400000-0000-4000-8000-000000000019', 1, '3 6
1 3 4', '2', false),
    ('b1400000-0000-4000-8000-000000000019', 2, '2 7
2 4', '-1', true),
    ('b1400000-0000-4000-8000-000000000019', 3, '1 0
5', '0', true),
    ('b1400000-0000-4000-8000-000000000020', 1, '6
3 1 2 4 0 5', '4', false),
    ('b1400000-0000-4000-8000-000000000020', 2, '4
5 5 5 5', '1', true),
    ('b1400000-0000-4000-8000-000000000020', 3, '5
1 3 2 5 4', '3', true);

