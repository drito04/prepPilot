# Coding problem bank

Admin requests require an admin token. Student requests require a student token.

| Method | Path | Result |
|---|---|---|
| GET | /api/admin/coding-problems/topics | Coding topic IDs and names |
| GET | /api/admin/coding-problems | All problem summaries, including archived problems |
| POST | /api/admin/coding-problems | Creates the problem and its test cases, returning its UUID with HTTP 201 |
| GET | /api/admin/coding-problems/{id} | Editable problem with every test case |
| PUT | /api/admin/coding-problems/{id} | Replaces the problem fields and ordered cases in one transaction, returning its UUID |
| GET | /api/coding-problems | Active PRACTICE/BOTH summaries, optionally filtered by topicId and difficulty |
| GET | /api/coding-problems/{id} | Active practice-eligible problem with visible samples and a count of hidden cases |
| POST | /api/coding/run | Runs the submitted code against visible samples without saving a submission |
| POST | /api/coding/submit | Judges against visible and hidden cases and saves the result |
| GET | /api/submissions | Returns up to 100 recent practice submissions for the signed-in student and the required `problemId` query parameter |

The create and update body contains topicId, title, statement, constraints, difficulty (EASY, MEDIUM, HARD), timeLimitMs (100–10000), memoryLimitMb (16–512), active, and cases. Each case has input and expectedOutput strings (up to 64 KiB each) and a hidden boolean. Case order matches the submitted list. Active problems require at least one visible sample and one hidden case.

To archive or restore, save the form with active set to false or true. Existing submissions keep their original verdict and counts.

## Question visibility

Admin create/update bodies also accept `visibility`: `PRACTICE`, `ASSESSMENT_ONLY`, or `BOTH`. Admin detail and problem summaries return it. Omitting it on create defaults to BOTH; omitting it on update preserves the existing value. V11 gives every existing problem BOTH to preserve its current uses.

Assessment-only problems return 404 through practice detail, Run, Submit, and practice history. They are excluded from the student practice list. Practice-only problems cannot be allocated to exams or used through exam detail/Run/Submit. Archived problems cannot be opened or executed through either flow.

Students load an exam problem through `GET /api/attempts/{attemptId}/coding/{problemId}`. This requires the student's own `IN_PROGRESS` attempt, a matching problem allocation, and an active coding timer. The response includes visible samples only. Exam Run and Submit perform the same checks before grading. Changing bank visibility affects current rounds until publication snapshots are implemented.

See [live visibility verification](question-bank/verify-visibility.md) for startup, UI and Postman checks.

## Editor and execution

From the repository root, start the separate Piston stack with `docker compose -f infra/piston/compose.yaml up -d piston`. Run `infra/piston/check-languages.ps1` from PowerShell on the Docker host to install missing runtimes and execute a smoke test for Python 3, Java, and C++. The frontend serves Monaco assets from the application itself.

Practice Run and Submit accept `problemId`, `sourceCode`, and `language` (`PYTHON`, `JAVA`, or `CPP`). Omitting the language uses Python for practice. Exam Run and Submit require `language` and take the problem ID from the path. Both flows limit `sourceCode` to 65,536 characters. Java submissions use `Main.java` and C++ submissions use `main.cpp`. Browser drafts are kept separately for each student, problem, and language.

A compilation failure returns `COMPILE_ERROR`, zero passed cases, and compiler diagnostics. For completed executions, `runtimeMs` records the longest reported test wall time when available. Submission history includes the language and optional timing.


## Shared exam integration

The coding routes use the shared exams and exam_attempts tables. The exam module owns publishing, starting attempts, finalization and overall results. No coding endpoint creates a second attempt.

| Caller | Endpoint or route | Use |
|---|---|---|
| Admin exam editor | /admin/exams/{examId}/coding | Open an exam's allocation form. The admin dashboard also offers an exam picker. |
| Admin API | GET /api/admin/coding-exams | List shared exams that have zero attempts. |
| Admin exam editor | PUT /api/admin/exams/{examId}/coding-problems/{problemId} | Attach an active problem to a shared exam before its first attempt, or change its allocation. Body example: `{"maxMarks":12}`. |
| Student attempt page | /student/attempts/{attemptId}/coding | Link from the shared attempt navigator to the coding section. |
| Student API | GET /api/attempts/{attemptId}/coding | Problems and best marks, including zero for unanswered problems. Available once coding has started or the attempt is finalized. |
| Student API | GET /api/attempts/{attemptId}/coding/{problemId} | Problem details and visible samples during the active coding phase. |
| Student API | POST /api/attempts/{attemptId}/coding/{problemId}/run | Send `sourceCode` and `language` to check the visible samples. |
| Student API | POST /api/attempts/{attemptId}/coding/{problemId}/submit | Send the same body to judge all cases and store the awarded marks. |
| Student API | GET /api/attempts/{attemptId}/coding/{problemId}/history | Submissions scoped to the signed-in student, attempt and problem. |

The [attempt API](aptitude-api.md#attempt-lifecycle) starts the coding timer and finalizes the assessment. An exam submission must acquire the owned, in-progress attempt before its coding deadline. The submission transaction holds the attempt row lock while judging and storing marks. The finalizer acquires the same lock before reading the marks and saving the total. Each problem contributes its highest submission score, rounded to two decimal places. Practice submissions have no attempt or marks.

The aptitude service locks exam_attempts at finalization. Its saved decimal score includes one mark per correct aptitude answer and the best coding marks for each assigned problem. The denominator includes both the aptitude question count and all assigned coding marks. V10 adds the exam and attempt foreign keys.

For a local database that already applied the aptitude branch through V9 before receiving coding migrations V5.2 and V5.3, enable Flyway out-of-order migrations for the first integrated startup (SPRING_FLYWAY_OUT_OF_ORDER=true in the core-service environment). Fresh installations and upgrades from the coding branch use the normal migration order.
