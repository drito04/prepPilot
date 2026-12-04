# Aptitude student API

Send a student JWT as an Authorization bearer token for each request.

Flyway V8 loads the supplied question bank and publishes ten 30-minute practice tests. Each test has 25 questions, with 20 quantitative questions and five split between logical and verbal. The existing exam list endpoint returns the practice tests after V8 is applied. The migration preserves source IDs and tags in the question bank. Student responses use the existing question DTO, which omits explanations and correct options.

| Method and path | Behavior |
| --- | --- |
| `GET /api/aptitude/exams` | List published tests with the signed-in student's attempt status and score, when available. |
| `GET /api/aptitude/practice/questions` | List question prompts, topics, difficulty, and company filters. |
| `POST /api/aptitude/practice/attempts` | Create and start a private practice quiz with `questionIds` and `durationMinutes`. |
| `POST /api/aptitude/exams/{examId}/attempts` | Start or resume the student's single attempt for this exam. |
| `GET /api/aptitude/attempts/{attemptId}` | Load the current attempt, including question progress and any final result. |
| `PUT /api/aptitude/attempts/{attemptId}/questions/{questionId}` | Apply a question action and return the updated attempt. |
| `POST /api/aptitude/attempts/{attemptId}/submit` | Finalize the attempt and return its result. Repeating the request returns the stored score. |

## Question actions

Send `{"action":"VISIT"}` on question open. Hover can use the current progress status without an API call. Send `{"action":"SAVE","optionId":"<option UUID>"}` to persist a selection, or send `{"action":"CLEAR"}` to remove the saved selection. Send `{"action":"MARK_FOR_REVIEW"}` or `{"action":"UNMARK_FOR_REVIEW"}` to change the review flag. Clearing preserves the flag. A saved answer counts toward the score even if marked for review.

Render the candidate's name using `candidateName` and the sidebar using the ordered `progress` entries. Use `number` as the label and `questionId` for navigation.

| Sidebar status | Color |
| --- | --- |
| `UNSEEN` | White |
| `UNANSWERED` | Red |
| `ANSWERED` | Green |
| `MARKED_FOR_REVIEW` | Purple |

The response contains `serverTime`, `expiresAt`, and `remainingSeconds`. Use these to initialize the browser countdown and refresh the attempt when it reaches zero. The server rejects question actions once the deadline passes. The next attempt read or submit finalizes the expired attempt using saved answers. Scores award one point per correct selection. Implement the calculator in the browser.

Practice quizzes accept 1–250 distinct question IDs and timers from 1–180 minutes. The response identifies attempts as `PRACTICE` or `TEST`. A future readiness model can select finalized built-in test scores using this distinction. The supplied question bank currently serves both sections. Separate assessment content is needed before built-in scores can reflect performance on unfamiliar questions.
