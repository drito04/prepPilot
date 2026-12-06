package com.prepPilot.core.dto;

import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

public final class CodingTags {
    private record Rule(String tag, Pattern title, Pattern statement) {
        Rule(String tag, String title, String statement) {
            this(tag, words(title), words(statement));
        }

        int score(String name, String prompt) {
            return (title.matcher(name).find() ? 2 : 0) + (statement.matcher(prompt).find() ? 1 : 0);
        }
    }

    private record Match(String tag, int score) {}

    private static final Pattern EXAMPLES = Pattern.compile("(?m)^\\s*(?:\\*{1,2})?(?:example\\s*\\d*|constraints|sample input)\\b");
    private static final Pattern ARRAY_INPUT = Pattern.compile("(?m)^\\s*input:\\s*(?:\\w+\\s*=\\s*)?\\[");
    private static final List<Rule> RULES = List.of(
            new Rule("Concurrency", "print foobar alternately|print zero even odd", "semaphores?|threads? (?:are|will|call)|synchronization"),
            new Rule("Recursion", "k th symbol in grammar|lexicographical numbers", "recursion|recursive"),
            new Rule("SQL", "sql", "sql schema|pandas schema"),
            new Rule("Two Pointers", "container with most water|trapping rain water|3sum|4sum|two pointers", "two pointers"),
            new Rule("Iterators", "iterator|flatten 2d vector", "implement an iterator"),
            new Rule("Linked Lists", "linked lists?|list nodes?", "linked lists?|listnode"),
            new Rule("Trees", "trees?|bst|trie", "binary trees?|binary search trees?|rooted trees?|tree nodes?|treenode|parent array|trie"),
            new Rule("Graphs", "graphs?|vertices|topological|shortest paths?|network delay|cheapest flights within k stops|course schedule|critical connections in a network|possible bipartition|water and jug problem", "graphs?|vertices|adjacency list|directed edges?|undirected edges?|connected components?|roads? connecting"),
            new Rule("Matrices", "matrix|matrices|grids?|sudoku|chessboard", "matrix|matrices|grids?|2d arrays?|sudoku|chessboard"),
            new Rule("Intervals", "intervals?|meeting rooms?|calendar|merge ranges", "intervals?|meeting rooms?|start and end times?"),
            new Rule("Bit Manipulation", "bits?|bitwise|xor|hamming|popcount|gray code", "bitwise|xor|hamming distance|set bits?|binary representation"),
            new Rule("Binary Search", "binary search|search in rotated|search insert", "binary search|logarithmic time"),
            new Rule("Dynamic Programming", "climbing stairs|edit distance|coin change|knapsack|house robber|keys keyboard|longest common subsequence|longest increasing subsequence|burst balloons|champagne tower|least operators to express number|tribonacci", "dynamic programming|memoization"),
            new Rule("Backtracking", "n queens|generate parentheses|combination sum|permutations|subsets|beautiful arrangement", "backtracking"),
            new Rule("Sorting", "sort|sorting|sorted", "sort the|sorting|sorted (?:array|list|order)|ascending order|descending order"),
            new Rule("Hash Maps", "hash maps?|frequenc(?:y|ies)|distinct values|anagrams?|two sum", "hash ?maps?|hash tables?|frequency of each|frequency map"),
            new Rule("Stacks", "stacks?|valid parentheses|reverse polish", "stack data structure|monotonic stack|reverse polish|valid parentheses"),
            new Rule("Queues", "queues?|deques?", "priority queues?|double ended queues?|queue data structure"),
            new Rule("Heaps", "heaps?|top k frequent|median from data stream", "min heap|max heap|priority queue"),
            new Rule("Geometry", "triangles?|rectangles?|circles?|convex hull|points on a line|skyline|angle between hands of a clock|mirror reflection", "cartesian|coordinates? plane|euclidean distance|axis aligned|rectangles?|convex hull"),
            new Rule("Combinatorics", "permutations?|combinations?|combinatorics", "number of (?:permutations|combinations|ways)|binomial coefficient"),
            new Rule("Math", "primes?|factorials?|divisors?|greatest common divisor|power|roman|fibonacci|pow|ugly number|fractions?|integers?|multiples?|digit|bulb switcher|calculate money|powers of three|day of the week|reaching points|remove 9|square numbers|perfect square|water and jug problem", "prime numbers?|divisors?|factorials?|greatest common divisor|least common multiple|modulo|decimal representation|digits?|fractions?"),
            new Rule("Greedy", "gas station|jump game|assign cookies|lemonade change", "greedy algorithm"),
            new Rule("Probability", "probability|random", "probability|uniformly at random"),
            new Rule("Simulation", "robot|game|simulation|design", "simulate|on each turn|takes? turns|each operation|you are playing|design a"),
            new Rule("Strings", "strings?|words?|substring|palindromes?|anagrams?|characters?|subsequence|excel sheet|strobogrammatic|defanging an ip address", "strings?|words?|substrings?|palindromes?|anagrams?|characters?|alphabet|letters?"),
            new Rule("Arrays", "arrays?|subarrays?|prefix sum|container with most water|trapping rain water", "arrays?|subarrays?|indices|prefix sum|sequence of integers"),
            new Rule("Search", "find|search|guess", "search for|find the index|locate"),
            new Rule("Counting", "count|number of|how many", "count the|number of (?:distinct|different|valid|possible)|how many"),
            new Rule("Optimization", "minimum|maximum|minimize|maximize|longest|shortest|largest|smallest|best|highest|lowest|maximal|minimal", "minimum|maximum|minimize|maximize|fewest|longest|shortest"));

    private CodingTags() {}

    private static Pattern words(String terms) {
        return Pattern.compile("\\b(?:" + terms + ")\\b");
    }

    private static String normalize(String text) {
        return text.toLowerCase(Locale.ROOT).replace('-', ' ').replace('_', ' ');
    }

    private static String problemDescription(String statement) {
        String originalMarker = "Original problem description:\n";
        int original = statement.indexOf(originalMarker);
        if (original >= 0) return statement.substring(original + originalMarker.length());
        int judgeHeader = statement.indexOf("\n\n");
        if (statement.startsWith("Judge format:") && judgeHeader >= 0) {
            return statement.substring(judgeHeader + 2);
        }
        return statement;
    }

    public static List<String> from(String topic, String title, String statement) {
        var tags = new LinkedHashSet<String>();
        if (!topic.equals("General DSA")) tags.add(topic);
        String name = normalize(title);
        String description = normalize(problemDescription(statement));
        String prompt = EXAMPLES.split(description, 2)[0];
        RULES.stream().map(rule -> new Match(rule.tag(), rule.score(name, prompt)))
                .filter(match -> match.score() > 0)
                .sorted(Comparator.comparingInt(Match::score).reversed())
                .limit(3)
                .map(Match::tag).forEach(tags::add);
        if (tags.isEmpty() && ARRAY_INPUT.matcher(description).find()) tags.add("Arrays");
        if (tags.isEmpty()) tags.add("Problem Solving");
        return List.copyOf(tags);
    }
}
