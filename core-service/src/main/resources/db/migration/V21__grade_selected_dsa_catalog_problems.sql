-- Console input and output contracts for the imported function-style prompts.
UPDATE coding_problems p SET statement = seed.console_format || E'\n\nOriginal problem description:\n' || p.statement
FROM (VALUES
    ('Maximum Subarray', 'Read n followed by n space-separated integers. Print the maximum sum of a nonempty contiguous subarray.'),
    ('First Missing Positive', 'Read n followed by n space-separated integers. Print the smallest positive integer absent from the array.'),
    ('Container With Most Water', 'Read n followed by n space-separated integers. Treat values as bar heights and print the maximum container area.'),
    ('Trapping Rain Water', 'Read n followed by n space-separated integers. Print the number of units of water trapped above the bars.'),
    ('Contains Duplicate', 'Read n followed by n space-separated integers. Print YES if any value repeats, or NO otherwise.'),
    ('Single Number', 'Read n followed by n space-separated integers. Every value occurs twice except one. Print that value.'),
    ('Best Time to Buy and Sell Stock', 'Read n followed by n space-separated integers. Print the greatest profit from one buy followed by one sell, or 0.'),
    ('Sort Colors', 'Read n followed by n space-separated integers. Values are 0, 1, or 2. Print the sorted values, separated by spaces.'),
    ('Move Zeroes', 'Read n followed by n space-separated integers. Print the values after moving all zeroes to the end, preserving order of the other values.'),
    ('Product of Array Except Self', 'Read n followed by n space-separated integers. Print the product of all values except that index, for each index in input order.'),
    ('Majority Element', 'Read n followed by n space-separated integers. A value appears more than n/2 times. Print it.'),
    ('Missing Number', 'Read n followed by n space-separated integers. The values are distinct and lie in [0,n]. Print the missing number.'),
    ('Plus One', 'Read n followed by n space-separated integers. The values are digits in most-significant-first order. Add one and print the resulting digits separated by spaces.'),
    ('Running Sum of 1d Array', 'Read n followed by n space-separated integers. Print each prefix sum, in input order.'),
    ('Maximum Product Subarray', 'Read n followed by n space-separated integers. Print the greatest product of a nonempty contiguous subarray.'),
    ('Find Minimum in Rotated Sorted Array', 'Read n followed by n space-separated integers. Print the smallest value.'),
    ('Longest Consecutive Sequence', 'Read n followed by n space-separated integers. Print the longest consecutive run of distinct values.'),
    ('House Robber', 'Read n followed by n space-separated integers. Print the greatest sum obtainable without selecting adjacent positions.'),
    ('Sqrt(x)', 'Read a nonnegative integer x. Print its square root rounded down.'),
    ('Palindrome Number', 'Read a signed integer. Print YES if its decimal representation is a palindrome, or NO otherwise.'),
    ('Power of Two', 'Read a signed integer. Print YES if it is a positive power of two, or NO otherwise.'),
    ('Power of Three', 'Read a signed integer. Print YES if it is a positive power of three, or NO otherwise.'),
    ('Number of 1 Bits', 'Read a nonnegative integer in decimal. Print its number of set bits.'),
    ('Reverse Integer', 'Read a signed 32-bit integer. Reverse its digits preserving the sign. Print 0 if the result overflows.'),
    ('Factorial Trailing Zeroes', 'Read a nonnegative integer n. Print how many trailing zeroes n factorial has.'),
    ('Add Digits', 'Read a nonnegative integer. Repeatedly sum its digits until one remains, then print it.'),
    ('Add Binary', 'Read two binary numbers on separate lines. Print their binary sum.'),
    ('Multiply Strings', 'Read two nonnegative decimal integers on separate lines. Print their product.'),
    ('Valid Anagram', 'Read two lowercase words on separate lines. Print YES if their letter counts match, or NO otherwise.'),
    ('Edit Distance', 'Read two words on separate lines. Print their edit distance.'),
    ('Valid Parentheses', 'Read one bracket sequence. Print YES if balanced, or NO otherwise.'),
    ('Length of Last Word', 'Read one line, then print the length of its last word.'),
    ('Longest Substring Without Repeating Characters', 'Read one line. Print the length of the longest substring with distinct characters.'),
    ('Longest Valid Parentheses', 'Read a string of parentheses. Print the longest length of a contiguous balanced substring.'),
    ('Search Insert Position', 'Read n and target, followed by n space-separated integers. Values are sorted. Print the zero-based lower bound of target.'),
    ('Find First and Last Position of Element in Sorted Array', 'Read n and target, followed by n space-separated integers. Print the first and last zero-based positions of target, or -1 -1. Values are sorted.'),
    ('Search in Rotated Sorted Array', 'Read n and target, followed by n space-separated integers. Values are distinct. Print the zero-based index of target, or -1.'),
    ('Unique Paths', 'Read positive integers m and n. Print the number of right-and-down paths across an m by n grid.')
) AS seed(title,console_format), topics t
WHERE p.topic_id=t.id AND t.name='General DSA' AND p.title=seed.title;

INSERT INTO test_cases (problem_id,sort_order,input_data,expected_output,is_hidden)
SELECT p.id,seed.position,seed.input,seed.expected,seed.hidden
FROM (VALUES
    ('Maximum Subarray', 1, '5
-2 1 -3 4 -1', '4', FALSE),
    ('Maximum Subarray', 2, '3
-4 -1 -7', '-1', TRUE),
    ('Maximum Subarray', 3, '1
8', '8', TRUE),
    ('Maximum Subarray', 4, '6
4 -1 2 1 -5 4', '6', TRUE),
    ('First Missing Positive', 1, '4
3 4 -1 1', '2', FALSE),
    ('First Missing Positive', 2, '3
1 2 0', '3', TRUE),
    ('First Missing Positive', 3, '4
7 8 9 11', '1', TRUE),
    ('First Missing Positive', 4, '3
1 1 2', '3', TRUE),
    ('Container With Most Water', 1, '9
1 8 6 2 5 4 8 3 7', '49', FALSE),
    ('Container With Most Water', 2, '2
1 1', '1', TRUE),
    ('Container With Most Water', 3, '4
4 3 2 1', '4', TRUE),
    ('Container With Most Water', 4, '3
0 0 0', '0', TRUE),
    ('Trapping Rain Water', 1, '6
4 2 0 3 2 5', '9', FALSE),
    ('Trapping Rain Water', 2, '1
9', '0', TRUE),
    ('Trapping Rain Water', 3, '4
0 1 2 3', '0', TRUE),
    ('Trapping Rain Water', 4, '4
3 0 0 3', '6', TRUE),
    ('Contains Duplicate', 1, '4
1 2 3 1', 'YES', FALSE),
    ('Contains Duplicate', 2, '3
1 2 3', 'NO', TRUE),
    ('Contains Duplicate', 3, '1
0', 'NO', TRUE),
    ('Contains Duplicate', 4, '4
-1 0 2 -1', 'YES', TRUE),
    ('Single Number', 1, '3
2 2 1', '1', FALSE),
    ('Single Number', 2, '5
4 1 2 1 2', '4', TRUE),
    ('Single Number', 3, '1
-4', '-4', TRUE),
    ('Single Number', 4, '5
0 -2 0 7 7', '-2', TRUE),
    ('Best Time to Buy and Sell Stock', 1, '6
7 1 5 3 6 4', '5', FALSE),
    ('Best Time to Buy and Sell Stock', 2, '5
7 6 4 3 1', '0', TRUE),
    ('Best Time to Buy and Sell Stock', 3, '1
4', '0', TRUE),
    ('Best Time to Buy and Sell Stock', 4, '4
3 3 1 9', '8', TRUE),
    ('Sort Colors', 1, '6
2 0 2 1 1 0', '0 0 1 1 2 2', FALSE),
    ('Sort Colors', 2, '1
2', '2', TRUE),
    ('Sort Colors', 3, '4
1 1 1 1', '1 1 1 1', TRUE),
    ('Sort Colors', 4, '4
2 2 0 0', '0 0 2 2', TRUE),
    ('Move Zeroes', 1, '5
0 1 0 3 12', '1 3 12 0 0', FALSE),
    ('Move Zeroes', 2, '1
0', '0', TRUE),
    ('Move Zeroes', 3, '3
2 -1 1', '2 -1 1', TRUE),
    ('Move Zeroes', 4, '4
0 0 -9 0', '-9 0 0 0', TRUE),
    ('Product of Array Except Self', 1, '4
1 2 3 4', '24 12 8 6', FALSE),
    ('Product of Array Except Self', 2, '4
0 1 2 0', '0 0 0 0', TRUE),
    ('Product of Array Except Self', 3, '3
-1 0 2', '0 -2 0', TRUE),
    ('Product of Array Except Self', 4, '2
4 5', '5 4', TRUE),
    ('Majority Element', 1, '3
3 2 3', '3', FALSE),
    ('Majority Element', 2, '1
-8', '-8', TRUE),
    ('Majority Element', 3, '7
2 2 1 1 1 2 2', '2', TRUE),
    ('Majority Element', 4, '5
-1 0 -1 3 -1', '-1', TRUE),
    ('Missing Number', 1, '3
3 0 1', '2', FALSE),
    ('Missing Number', 2, '1
0', '1', TRUE),
    ('Missing Number', 3, '1
1', '0', TRUE),
    ('Missing Number', 4, '4
4 0 1 3', '2', TRUE),
    ('Plus One', 1, '3
1 2 3', '1 2 4', FALSE),
    ('Plus One', 2, '2
9 9', '1 0 0', TRUE),
    ('Plus One', 3, '1
0', '1', TRUE),
    ('Plus One', 4, '4
9 0 0 9', '9 0 1 0', TRUE),
    ('Running Sum of 1d Array', 1, '4
1 2 3 4', '1 3 6 10', FALSE),
    ('Running Sum of 1d Array', 2, '1
-2', '-2', TRUE),
    ('Running Sum of 1d Array', 3, '5
0 -1 3 -5 2', '0 -1 2 -3 -1', TRUE),
    ('Running Sum of 1d Array', 4, '4
0 0 0 0', '0 0 0 0', TRUE),
    ('Maximum Product Subarray', 1, '4
2 3 -2 4', '6', FALSE),
    ('Maximum Product Subarray', 2, '3
-2 0 -1', '0', TRUE),
    ('Maximum Product Subarray', 3, '3
-2 3 -4', '24', TRUE),
    ('Maximum Product Subarray', 4, '1
-9', '-9', TRUE),
    ('Find Minimum in Rotated Sorted Array', 1, '5
3 4 5 1 2', '1', FALSE),
    ('Find Minimum in Rotated Sorted Array', 2, '7
4 5 6 7 0 1 2', '0', TRUE),
    ('Find Minimum in Rotated Sorted Array', 3, '1
-5', '-5', TRUE),
    ('Find Minimum in Rotated Sorted Array', 4, '3
1 2 3', '1', TRUE),
    ('Longest Consecutive Sequence', 1, '6
100 4 200 1 3 2', '4', FALSE),
    ('Longest Consecutive Sequence', 2, '5
0 0 -1 1 -2', '4', TRUE),
    ('Longest Consecutive Sequence', 3, '1
1', '1', TRUE),
    ('Longest Consecutive Sequence', 4, '4
1 3 5 7', '1', TRUE),
    ('House Robber', 1, '4
1 2 3 1', '4', FALSE),
    ('House Robber', 2, '5
2 7 9 3 1', '12', TRUE),
    ('House Robber', 3, '1
0', '0', TRUE),
    ('House Robber', 4, '4
2 1 1 2', '4', TRUE),
    ('Sqrt(x)', 1, '4', '2', FALSE),
    ('Sqrt(x)', 2, '8', '2', TRUE),
    ('Sqrt(x)', 3, '0', '0', TRUE),
    ('Sqrt(x)', 4, '2147395600', '46340', TRUE),
    ('Palindrome Number', 1, '121', 'YES', FALSE),
    ('Palindrome Number', 2, '-121', 'NO', TRUE),
    ('Palindrome Number', 3, '10', 'NO', TRUE),
    ('Palindrome Number', 4, '0', 'YES', TRUE),
    ('Power of Two', 1, '16', 'YES', FALSE),
    ('Power of Two', 2, '3', 'NO', TRUE),
    ('Power of Two', 3, '0', 'NO', TRUE),
    ('Power of Two', 4, '-2147483648', 'NO', TRUE),
    ('Power of Three', 1, '27', 'YES', FALSE),
    ('Power of Three', 2, '45', 'NO', TRUE),
    ('Power of Three', 3, '1', 'YES', TRUE),
    ('Power of Three', 4, '-3', 'NO', TRUE),
    ('Number of 1 Bits', 1, '11', '3', FALSE),
    ('Number of 1 Bits', 2, '128', '1', TRUE),
    ('Number of 1 Bits', 3, '0', '0', TRUE),
    ('Number of 1 Bits', 4, '2147483647', '31', TRUE),
    ('Reverse Integer', 1, '123', '321', FALSE),
    ('Reverse Integer', 2, '-120', '-21', TRUE),
    ('Reverse Integer', 3, '1534236469', '0', TRUE),
    ('Reverse Integer', 4, '0', '0', TRUE),
    ('Factorial Trailing Zeroes', 1, '3', '0', FALSE),
    ('Factorial Trailing Zeroes', 2, '5', '1', TRUE),
    ('Factorial Trailing Zeroes', 3, '25', '6', TRUE),
    ('Factorial Trailing Zeroes', 4, '100', '24', TRUE),
    ('Add Digits', 1, '38', '2', FALSE),
    ('Add Digits', 2, '0', '0', TRUE),
    ('Add Digits', 3, '99999', '9', TRUE),
    ('Add Digits', 4, '1000', '1', TRUE),
    ('Add Binary', 1, '11
1', '100', FALSE),
    ('Add Binary', 2, '1010
1011', '10101', TRUE),
    ('Add Binary', 3, '0
0', '0', TRUE),
    ('Add Binary', 4, '11111
1', '100000', TRUE),
    ('Multiply Strings', 1, '2
3', '6', FALSE),
    ('Multiply Strings', 2, '123
456', '56088', TRUE),
    ('Multiply Strings', 3, '0
9999', '0', TRUE),
    ('Multiply Strings', 4, '99999
99999', '9999800001', TRUE),
    ('Valid Anagram', 1, 'anagram
nagaram', 'YES', FALSE),
    ('Valid Anagram', 2, 'rat
car', 'NO', TRUE),
    ('Valid Anagram', 3, 'ab
ba', 'YES', TRUE),
    ('Valid Anagram', 4, 'aab
aba', 'YES', TRUE),
    ('Edit Distance', 1, 'horse
ros', '3', FALSE),
    ('Edit Distance', 2, 'intention
execution', '5', TRUE),
    ('Edit Distance', 3, 'same
same', '0', TRUE),
    ('Edit Distance', 4, 'kitten
sitting', '3', TRUE),
    ('Valid Parentheses', 1, '()[]{}', 'YES', FALSE),
    ('Valid Parentheses', 2, '([)]', 'NO', TRUE),
    ('Valid Parentheses', 3, '{[]}', 'YES', TRUE),
    ('Valid Parentheses', 4, '((', 'NO', TRUE),
    ('Length of Last Word', 1, 'Hello World', '5', FALSE),
    ('Length of Last Word', 2, '   fly me   to   the moon  ', '4', TRUE),
    ('Length of Last Word', 3, 'luffy is still joyboy', '6', TRUE),
    ('Length of Last Word', 4, 'x', '1', TRUE),
    ('Longest Substring Without Repeating Characters', 1, 'abcabcbb', '3', FALSE),
    ('Longest Substring Without Repeating Characters', 2, 'bbbbb', '1', TRUE),
    ('Longest Substring Without Repeating Characters', 3, 'pwwkew', '3', TRUE),
    ('Longest Substring Without Repeating Characters', 4, 'abba', '2', TRUE),
    ('Longest Valid Parentheses', 1, '(()', '2', FALSE),
    ('Longest Valid Parentheses', 2, ')()())', '4', TRUE),
    ('Longest Valid Parentheses', 3, '()(())', '6', TRUE),
    ('Longest Valid Parentheses', 4, '((((', '0', TRUE),
    ('Search Insert Position', 1, '4 5
1 3 5 6', '2', FALSE),
    ('Search Insert Position', 2, '4 2
1 3 5 6', '1', TRUE),
    ('Search Insert Position', 3, '4 7
1 3 5 6', '4', TRUE),
    ('Search Insert Position', 4, '1 0
2', '0', TRUE),
    ('Find First and Last Position of Element in Sorted Array', 1, '6 8
5 7 7 8 8 10', '3 4', FALSE),
    ('Find First and Last Position of Element in Sorted Array', 2, '6 6
5 7 7 8 8 10', '-1 -1', TRUE),
    ('Find First and Last Position of Element in Sorted Array', 3, '3 1
1 1 1', '0 2', TRUE),
    ('Find First and Last Position of Element in Sorted Array', 4, '1 -2
-2', '0 0', TRUE),
    ('Search in Rotated Sorted Array', 1, '7 0
4 5 6 7 0 1 2', '4', FALSE),
    ('Search in Rotated Sorted Array', 2, '7 3
4 5 6 7 0 1 2', '-1', TRUE),
    ('Search in Rotated Sorted Array', 3, '1 1
1', '0', TRUE),
    ('Search in Rotated Sorted Array', 4, '3 1
1 2 3', '0', TRUE),
    ('Unique Paths', 1, '3 7', '28', FALSE),
    ('Unique Paths', 2, '3 2', '3', TRUE),
    ('Unique Paths', 3, '1 9', '1', TRUE),
    ('Unique Paths', 4, '5 5', '70', TRUE)
) AS seed(title,position,input,expected,hidden)
JOIN coding_problems p ON p.title=seed.title
JOIN topics t ON t.id=p.topic_id AND t.name='General DSA';
