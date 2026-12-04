# Coding problem authoring contract v1

Use UTF-8 JSON, one file per problem. The complete example is `example-PP-COD-0001.json`. This is the source-content format for future validation/import, not the current admin request body.

| Field | Rule |
|---|---|
| schemaVersion | Integer 1; identifies the file format. |
| stableId | Immutable unique `PP-COD-NNNN`; never derive identity from mutable title/topic. Planned IDs 0001–0250 are reserved. |
| version | Positive integer, initially 1; increment for statement, constraints, solution, or test changes. Later publication snapshots retain the exact selected version. |
| title | Nonblank, maximum 200 characters; descriptive and unique within this curated plan. |
| topic | Exactly one canonical coding topic name from the outline. Map to an existing topic UUID after validating its category. |
| difficulty | `EASY`, `MEDIUM`, or `HARD`; review based on the intended algorithm, not title alone. |
| visibility | Proposed `PRACTICE`, `ASSESSMENT_ONLY`, or `BOTH`; enforced in task 2, not presently supported. |
| active | Boolean. Inactive means unavailable regardless of visibility. |
| statement | Complete student-facing task, definitions, tie-breaking rules, and indexing convention. |
| inputFormat / outputFormat | Required nonblank strings; deterministic stdin/stdout contract. Specify ordering and sentinels. No interactive input, files, or function-only judging. |
| constraints | Nonempty string array defining valid input ranges and structural rules. Define overflow requirements. |
| timeLimitMs | Integer 100–10000; proposed default 2000. Benchmark in every supported language before release. |
| memoryLimitMb | Integer 16–512; proposed default 256. Validate JVM viability with the installed sandbox. |
| referenceSolution | Language, filename, full source, explanation, timeComplexity, spaceComplexity. Author-only; never part of student payloads. |
| cases | Ordered array with unique local `id`, contiguous `sortOrder` from 1, string `input` and `expectedOutput`, and Boolean `hidden`. At least two samples and five meaningful hidden cases for new curated content. |
| cases[].explanation | Required on visible samples; explain why the displayed output is correct. |
| cases[].rationale | Required on hidden tests; name the boundary or plausible wrong approach caught. Author-only. |

## Existing-code compatibility

The database UUID remains the internal relational ID. Add a unique stable import key later; do not replace UUIDs or rename old problems as part of seeding. Existing admin questions need their own stable-key assignment policy, separate from the reserved curated range (for example `ADMIN-<UUID>`). Stable key plus content version identifies a source revision; schemaVersion identifies the JSON format.

The current admin `Form` accepts `topicId`, `title`, `statement`, `constraints`, `difficulty`, `timeLimitMs`, `memoryLimitMb`, `active`, and `cases`. Each case currently accepts only `input`, `expectedOutput`, and `hidden`; list order becomes sortOrder. Input/output format and sample explanations can be composed into the public statement for this API. Join constraints into its text field. Never compose hidden rationales or reference source into that statement.

Stable import keys, content versions, reference solutions, separate input/output fields, and problem visibility are not current database columns. Keep source-only metadata in these authoring files until later tasks add explicit storage/mapping. Do not submit this full JSON directly to the current admin endpoint and assume every field is retained.

The current controller permits active questions with only one sample and one hidden test. Preserve valid existing content; the stronger two/five rule applies to newly curated files. Each input and expected output must fit independently within 65,536 UTF-8 bytes. Runner output caps must also be checked before release; do not assume the database size allowance is the runner's output allowance.

Supported submission languages are PYTHON (`main.py`), JAVA (`Main.java`, public class Main), and CPP (`main.cpp`). At least one author reference solution is required per problem. Use Piston for executing references and submissions; no student code runs on the development host.

## Judging and test design

Current output matching uses Java `String.lines()`, strips trailing whitespace from each line, joins with LF, then strips trailing whitespace from the complete output. Internal spaces and leading spaces on nonblank lines remain significant. There is no float tolerance or custom checker. Define a unique output for tasks with multiple valid solutions (e.g. lexicographically smallest result), or output only a scalar such as optimal cost/count.

Run executes visible samples. Submit executes visible AND hidden tests; all tests currently count equally. For the example, Run has 2 tests and Submit has 10. Do not equate hidden-test count with the grading denominator. Marks are round-specific, not part of the question authoring file.

New tests must cover ordinary cases, minimum/maximum permitted sizes, zeros/negatives when valid, duplicates or ties when relevant, overflow, and an algorithm-specific trap. Verify expected outputs independently as well as against the reference. Avoid many redundant cases that accidentally overweight one behavior. Never include malformed input unless handling it is explicitly part of the task.

Two tasks are duplicates if only their story, variable names, or constants differ. Related tasks are allowed when they require meaningfully different outputs or techniques (e.g. longest sum-K subarray versus counting sum-K subarrays). Review all completed statements, not just titles, at each batch gate.

## Plan conventions

The ten topics each contain 25 tasks. Batch 1 deliberately spans all ten topics and includes five easy array questions. Remaining batches are provisional groups of 25; rebalance later if pilot results reveal gaps. The initial visibility split is 200 BOTH and 50 ASSESSMENT_ONLY. PRACTICE remains a supported proposed option; a practice-only quota is unnecessary because BOTH already supplies practice coverage. These flags are authoring targets only until access controls exist.

Preserve current question availability by migrating existing problems to BOTH in task 2. Reserve questions only after their practice-list, detail, Run, and Submit authorization paths enforce visibility. Reference solutions and hidden tests must stay server-side even for BOTH questions.
