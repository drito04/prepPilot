# Coding question bank: task 1

Prepared 4 December 2026. Scope: inventory, authoring contract, one complete example, and an outline of 250 distinct tasks. No database migrations or application behavior were changed.

## Inventory status

**Live admin-added inventory is pending.** Docker's named pipe returned access denied, and the local application API connection returned Windows socket error 10013. Neither a zero count nor a complete inventory can be inferred from the source files. Run the read-only `inventory.sql` against the configured application PostgreSQL database once access is available. Reconcile its results before importing anything.

Source-confirmed seed (V5_1; live presence and later admin edits unverified):

| Existing UUID | Title | Topic | Difficulty | Sample tests | Hidden tests | Planned stable ID |
|---|---|---|---|---:|---:|---|
| 65648a47-b246-431e-9235-fddd6946e982 | Sum of Two Integers | Basic Arithmetic | EASY | 1 | 2 | PP-COD-0226 |

The sample is `2 3 -> 5`; hidden cases are `-7 2 -> -5` and `0 0 -> 0`. It has no stored reference solution. Its input/output specification is embedded in its statement. Preserve this UUID and any submission/exam references. Do not create another sum-of-two-integers question for the plan.

Source-confirmed coding topics: Arrays, Strings, Hash Maps, Recursion, Sorting and Searching, Dynamic Programming (V5), plus Basic Arithmetic (V5_1). Graphs, Trees, and Stacks and Queues are proposed additions; their live existence is unverified. Topic names are case-insensitively unique across all categories, so resolve existing names and check category before insertion.

## Deliverables

- `question-format.md`: authoring contract and mapping to the existing implementation.
- `example-PP-COD-0001.json`: complete array-sum example with Python reference solution, two samples and eight hidden tests.
- `outline-250.md`: topic counts, first batch, and all 250 planned titles.
- `outline-250.csv`: the same plan as machine-readable rows, including stable IDs and batch numbers.
- `inventory.sql`: read-only query for actual bank metadata, author role, test counts, and current usage.

The 250 is the curated target, including the existing seeded addition problem. Unrelated admin-created questions stay intact and can make the final bank larger than 250. Do not silently count unrelated existing questions as curated content. If an existing admin task matches a planned task, review its statement/tests and map it rather than duplicate it.

## Verification and remaining gate

Checked outline count, unique IDs/titles, ten batches of 25, five easy array problems in batch 1, and example test expectations using independent arithmetic. Reference execution and real Run/Submit validation remain task 4; these were not claimed here. Task 1 closes after the live inventory is captured and overlaps are reconciled. The format below is the working proposal for review, not an already implemented API or schema.
