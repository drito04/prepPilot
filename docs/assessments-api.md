# Campus profiles and staff assessment API

Send a bearer token for every request. Staff routes allow `ADMIN` and `INTERVIEWER`. The role-specific coding bank editor is covered by the [Coding API](api-coding.md).

## Student profiles and uploads

| Method and path | Access | Result |
| --- | --- | --- |
| `GET /api/me/profile` | Student | Basic profile with `branch`, `graduationYear`, `cgpa`, `targetCompanyType`, and `updatedAt`. |
| `PUT /api/me/profile` | Student | Accepts the same profile fields except `updatedAt` as JSON and returns the saved profile. |
| `GET /api/me/campus-profile` | Student | Returns the signed-in student's campus profile and completion status. |
| `PUT /api/me/campus-profile` | Student | Saves the campus profile from a multipart form and returns the updated profile. |
| `GET /api/me/campus-profile/{file}` | Student | Downloads the student's own `photo` or `resume`. |
| `GET /api/staff/students` | Staff | Lists enabled students with completed profiles. Use their IDs when assigning an assessment. |
| `GET /api/staff/students/{id}/{file}` | Staff | Downloads a student's `photo` or `resume` by student UUID. |

Campus profile fields are `id` (student UUID), `name`, `department`, `rollNumber`, `cgpa`, `tenthMarks`, `twelfthMarks`, `hasResume`, `hasPhoto`, and `complete`.

Send `multipart/form-data` with `department`, `rollNumber`, `cgpa` (0–10), and `tenthMarks` and `twelfthMarks` (percentages from 0–100). Numeric values allow up to two decimal places. Send `resume` as a PDF up to 3 MiB and `photo` as a PNG or JPEG up to 1 MiB. Both files are needed for a complete profile. On later updates, omit either file part to keep the saved file. File responses are binary with their media type and `Cache-Control: no-store`. A missing file returns 404.

A complete campus profile is required to open published tests. Students can still start self-directed aptitude practice with an incomplete profile.

## Staff assessment creation

| Method and path | Result |
| --- | --- |
| `GET /api/staff/assessments/bank` | Returns `aptitude`, `coding`, and `topics` arrays for the assessment builder. |
| `POST /api/staff/assessments` | Publishes a combined assessment for selected students. Returns HTTP 201 with `id` (exam UUID) and `assignedCount`. |

Bank items include `id`, `topic`, `difficulty`, nullable `company`, `label`, `assignable`, and `tags`. The builder supports search, difficulty and company filters, an aptitude topic or coding tag filter, and a selected-only view. Filters preserve selections and marks. Coding bank selections require at least one visible test case.

| Create field | Contract |
| --- | --- |
| `scheduledAt` | Optional ISO 8601 timestamp. Omit it to open immediately. |
| `closesAt` | Required ISO 8601 timestamp after opening. Both sections close at this time. |
| `title` | Required, up to 200 characters. |
| `durationMinutes` | Required aptitude duration, 1–180 minutes. |
| `codingDurationMinutes` | Optional independent coding duration, 1–180 minutes. Defaults to 30. |
| `studentIds` | 1–500 distinct UUIDs of enabled students with complete profiles. |
| `aptitudeIds`, `customAptitude` | Required arrays. Select or author 1–250 aptitude questions in total. |
| `codingIds`, `customCoding` | Required arrays. Select or author 1–25 coding problems in total. |
| `codingMarks` | Optional object keyed by UUIDs in `codingIds`. Values are integers from 1–1,000. Unspecified allocations default to 10. |

Provide an empty array for a content source you are not using. IDs within each bank selection must be distinct. A custom aptitude question has `topicId`, `difficulty`, `statement`, and `options`, with optional `company` and `explanation`. For MCQs, supply 2–8 distinct options and a one-based `correctOption`. For fill-in questions, use `options: []` and provide `correctText` instead.

A custom coding problem has `topicId`, `difficulty`, `title`, `statement`, and 2–25 `cases` containing `input`, `expectedOutput`, and `hidden`. Include at least one visible and one hidden case. Optional fields are `company`, `constraints`, and `maxMarks` (1–1,000, default 10). These custom coding problems are created as `ASSESSMENT_ONLY` and are excluded from the student coding practice catalog.

See the [attempt lifecycle](aptitude-api.md#attempt-lifecycle) for the student flow and the [coding API](api-coding.md#shared-exam-integration) for execution and marks.

## Assigned assessment and grading

Students open their assessment from **Assigned Tests**. The aptitude section runs first, then the student starts a separate coding timer. The overall closing time applies to both sections. The assessment hides workspace navigation and returns the student to the active attempt when it is discovered in a fresh tab.

Browser focus loss, visibility changes, fullscreen exit, and another PrepPilot tab opening the same assessment can produce interruption reports. Overlapping signals are grouped into one interruption while the student is away. A warning prompts the student to return to fullscreen or acknowledge the interruption. Refresh and close use the browser's native leave warning. Desktop app switching and minimizing depend on focus signals from the browser. The browser and operating system retain control of tab and window actions.

| Method and path | Access | Result |
| --- | --- | --- |
| `GET /api/attempts/active-assessment` | Student | Returns an active assigned `attemptId` or `null`. |
| `PUT /api/attempts/{id}/tab-switches/{eventId}` | Student | Reports an interruption with a client-generated UUID. Repeating the UUID is safe. The server records the section and timestamp for eligible attempts owned by the caller. |
| `GET /api/admin/assessment-reviews` | Admin | Lists assigned attempts available for review. |
| `GET /api/admin/assessment-reviews/{id}` | Admin | Returns aptitude answers, coding submissions, test cases, interruption history, and release status. |
| `PUT /api/admin/assessment-reviews/{id}/release` | Admin | Accepts `grades` with one entry per coding problem and an optional `deduction`. Releases the final score to the student. |

Each grade contains `problemId`, `marks`, and optional `feedback`. A deduction requires a recorded interruption and cannot exceed earned marks. Staff review determines the deduction. Assigned assessment results appear to the student after release.

## Deployment and verification

Rebuild the standard Compose stack with `docker compose up -d --build --wait`. Flyway applies V19–V24 on startup to add scheduling, import and grade the DSA catalog, add assessment closing times and manual review, and store interruption reports. Keep existing migration checksums and database volumes.

1. Assign a short test to a complete student profile with an aptitude question and a coding problem. Exercise both banks' filters and confirm the selected questions remain checked.
2. Start the test in Chrome. Verify fullscreen, hidden workspace navigation, and independent aptitude and coding timers. Open PrepPilot in a fresh tab to verify it returns to the active attempt.
3. Switch tabs and return. Verify the warning and confirm the test timer continues. Check window switching and minimizing separately on the target browser and OS.
4. After submission, open **Assessment Reviews** and confirm the interruption times and sections. Release marks with an optional deduction and verify the student sees the released total.
