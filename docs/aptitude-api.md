# Aptitude and student attempt API

Send a student JWT as an Authorization bearer token for each request.

Flyway V8 loads the supplied question bank and publishes ten 30-minute tests. Each has 25 questions, with 20 quantitative questions and five split between logical and verbal. The exam list also includes staff-assigned assessments for the selected student. Student question responses omit explanations and accepted answers.

| Method and path | Behavior |
| --- | --- |
| `GET /api/aptitude/exams` | List published tests with the signed-in student's attempt status and score, when available. |
| `GET /api/aptitude/practice/questions` | List catalog metadata (`id`, `topic`, `difficulty`, `companies`). Prompts arrive in the attempt response. |
| `POST /api/aptitude/practice/attempts` | Create and start a private practice quiz with `questionIds` and `durationMinutes`. |
| `POST /api/aptitude/exams/{examId}/attempts` | Start or resume the student's single attempt for this exam. |
| `GET /api/aptitude/attempts/{attemptId}` | Load the current attempt, including question progress and any final result. |
| `PUT /api/aptitude/attempts/{attemptId}/questions/{questionId}` | Apply a question action and return the updated attempt. |
| `POST /api/aptitude/attempts/{attemptId}/submit` | Finish aptitude. Returns the final result for an aptitude-only attempt or opens the coding start screen for a combined attempt. |
| `POST /api/aptitude/attempts/{attemptId}/start-coding` | Start the independent coding timer after aptitude. Repeating this call keeps the original coding deadline. |
| `POST /api/aptitude/attempts/{attemptId}/finish-coding` | Finalize a combined attempt after coding has started. |

## Question actions

Send `{"action":"VISIT"}` on question open. Send `{"action":"SAVE","optionId":"<option UUID>"}` to save a multiple-choice selection or `{"action":"SAVE","answerText":"42"}` to save a fill-in answer of up to 500 characters. Send only the answer field appropriate to the question. Fill-in answers are trimmed and matched without regard to case. Send `{"action":"CLEAR"}` to remove an answer, or use `MARK_FOR_REVIEW` and `UNMARK_FOR_REVIEW` to change the review flag. Clearing preserves the flag. Saved answers count even when marked for review.

Render the candidate's name using `candidateName` and the sidebar using the ordered `progress` entries. Use `number` as the label and `questionId` for navigation.

| Sidebar status | Color |
| --- | --- |
| `UNSEEN` | White |
| `UNANSWERED` | Red |
| `ANSWERED` | Green |
| `MARKED_FOR_REVIEW` | Purple |

## Attempt lifecycle

Opening a published test requires a [complete campus profile](assessments-api.md#student-profiles-and-uploads). A student can open only one attempt per published exam. For assigned-only exams, unassigned students receive 404. Self-directed practice creates a private quiz with 1–250 distinct catalog question IDs and a timer of 1–180 minutes.

Use `phase` to decide which section to display. `status` is `IN_PROGRESS` until the attempt is finalized as `SUBMITTED` or `EXPIRED`.

| Phase | Client behavior |
| --- | --- |
| `APTITUDE` | Display questions and save answers before the server deadline. Use `serverTime`, `expiresAt`, and `remainingSeconds` for the countdown. |
| `CODING_READY` | Aptitude was submitted or expired. The coding countdown starts only after `start-coding`. Refresh the attempt after aptitude reaches zero to get this phase. |
| `CODING` | Read the new `expiresAt` and use the [exam coding endpoints](api-coding.md#shared-exam-integration). Call `finish-coding` to submit the combined assessment. |
| `FINISHED` | Render the saved score, `maxScore`, and `finalizedAt`. |

For aptitude-only attempts, submitting or reading the attempt after the deadline finalizes the saved answers. After a combined attempt's coding deadline, reading the attempt finalizes both sections. The API awards one mark per correct aptitude answer and includes the best coding marks for each allocated problem in the combined score. The response identifies attempts as `PRACTICE` or `TEST` through `examType`.
