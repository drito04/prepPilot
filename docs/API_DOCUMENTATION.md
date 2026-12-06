# API Documentation

**Documentation date:** 2026-12-06
**Base URL:** `http://localhost:8088`
**Direct core URL:** `http://localhost:8080`
**OpenAPI:** `/v3/api-docs` and `/swagger-ui.html` only directly on core

## Authentication

### Legacy JWT

Send `Authorization: Bearer <accessToken>` to protected endpoints.

JWT claims:

- `sub`: application user UUID
- `role`: `STUDENT`, `INTERVIEWER` or `ADMIN`
- `iat`, `exp`: Unix timestamps

`JWT_SECRET` is a raw UTF-8 secret shared by core and realtime and must be at least 32 bytes.

### Clerk

In Clerk mode, the browser sends its Clerk session token as the bearer token. Core verifies it and resolves a PrepPilot application user. Password routes and password-based admin creation are denied.

## Response conventions

Success resources are returned directly. Lists are arrays. Validation failures use:

```json
{
  "timestamp": "2026-12-06T12:00:00Z",
  "status": 400,
  "error": "BAD_REQUEST",
  "message": "Validation failed",
  "path": "/api/example",
  "details": [
    { "field": "email", "message": "must be a valid email" }
  ]
}
```

The gateway converts upstream unavailability to a JSON 502 response. HTTP 401 with a legacy bearer token expires the frontend session only if a token was sent.

## Public authentication endpoints

Source: `core-service/src/main/java/com/prepPilot/core/controller/AuthController.java`

| Method | Path | Access | Body | Result |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | Public in legacy mode | `fullName`, `email`, `password` | 201 message; creates unverified student and sends OTP |
| POST | `/api/auth/verify-email` | Public | `email`, `otp` | 200 login response |
| POST | `/api/auth/resend-verification` | Public | `email` | 200 message |
| POST | `/api/auth/login` | Public | `email`, `password` | 200 login response; 403 until verified |
| POST | `/api/auth/forgot-password` | Public | `email` | 200 anti-enumeration message |
| POST | `/api/auth/reset-password` | Public | `email`, `otp`, `newPassword` | 200 message |
| GET | `/api/auth/session` | Clerk signed-in | — | Clerk user ID, role and expiry |

Login/verification responses:

```json
{
  "accessToken": "<jwt>",
  "tokenType": "Bearer",
  "expiresIn": 7200,
  "user": {
    "id": "<uuid>",
    "email": "student@example.com",
    "fullName": "Student Name",
    "role": "STUDENT",
    "createdAt": "2026-12-06T12:00:00Z"
  }
}
```

OTP rules are in `AuthService` and `OtpCode`; defaults include ten-minute TTL, five attempts, sixty-second resend cooldown and five sends per hour.

## Current user and basic profile

Source: `MeController.java`, `ProfileController.java`

| Method | Path | Access | Body | Result |
| --- | --- | --- | --- | --- |
| GET | `/api/me` | Authenticated | — | Current user |
| GET | `/api/me/profile` | STUDENT | — | Basic profile |
| PUT | `/api/me/profile` | STUDENT | Profile fields | Replaced basic profile |

Basic profile fields are `branch`, `graduationYear`, `cgpa`, `targetCompanyType`, `updatedAt`.

## Admin users

Source: `AdminUserController.java`

| Method | Path | Access | Body | Result |
| --- | --- | --- | --- | --- |
| POST | `/api/admin/users` | ADMIN; denied in Clerk mode | `fullName`, `email`, `password`, `role` | 201 created user |

## Campus profiles and staff students

Source: `CampusProfileController.java`

| Method | Path | Access | Body/params | Result |
| --- | --- | --- | --- | --- |
| GET | `/api/me/campus-profile` | STUDENT | — | Own campus profile |
| PUT | `/api/me/campus-profile` | STUDENT | `multipart/form-data` | Updated campus profile |
| GET | `/api/me/campus-profile/photo` | STUDENT | — | Own PNG/JPEG |
| GET | `/api/me/campus-profile/resume` | STUDENT | — | Own PDF attachment |
| GET | `/api/staff/students` | ADMIN/INTERVIEWER | — | Complete-profile enabled students |
| GET | `/api/staff/students/{id}/photo` | ADMIN/INTERVIEWER | — | Student PNG/JPEG |
| GET | `/api/staff/students/{id}/resume` | ADMIN/INTERVIEWER | — | Student PDF |

Campus multipart fields:

- `department` 1–80 characters
- `rollNumber` 1–64 characters
- `cgpa` 0–10, up to 2 decimal places
- `tenthMarks`, `twelfthMarks` 0–100, up to 2 decimal places
- `resume`: PDF, maximum 3 MiB
- `photo`: PNG/JPEG, maximum 1 MiB

Completeness requires branch, CGPA, roll number, 10th marks, 12th marks, resume and photo.

## Aptitude

Source: `AptitudeExamController.java`, `AptitudeExamService.java`

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/aptitude/exams` | STUDENT | Published and assigned exams |
| POST | `/api/aptitude/exams/{examId}/attempts` | STUDENT | Start/resume an exam |
| GET | `/api/aptitude/practice/questions` | STUDENT | Practice catalog |
| POST | `/api/aptitude/practice/attempts` | STUDENT | Create private practice attempt |
| GET | `/api/aptitude/attempts/{attemptId}` | STUDENT | Current attempt and answers |
| PUT | `/api/aptitude/attempts/{attemptId}/questions/{questionId}` | STUDENT | Apply question action |
| POST | `/api/aptitude/attempts/{attemptId}/submit` | STUDENT | Finish aptitude |
| POST | `/api/aptitude/attempts/{attemptId}/start-coding` | STUDENT | Start separate coding timer |
| POST | `/api/aptitude/attempts/{attemptId}/finish-coding` | STUDENT | Finish combined attempt |

Practice request:

```json
{
  "questionIds": ["<uuid>", "<uuid>"],
  "durationMinutes": 30
}
```

Question action request variants:

```json
{ "action": "VISIT" }
{ "action": "SAVE", "optionId": "<option uuid>" }
{ "action": "SAVE", "answerText": "42" }
{ "action": "CLEAR" }
{ "action": "MARK_FOR_REVIEW" }
{ "action": "UNMARK_FOR_REVIEW" }
```

Attempt phases:

- `APTITUDE`
- `CODING_READY`
- `CODING`
- `FINISHED`

The attempt response identifies `PRACTICE` or `TEST`, contains server time/deadline/remaining seconds, ordered progress, student questions and final score fields.

## Coding problem bank

Source: `CodingProblemBankController.java`

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/coding-problems` | STUDENT | Practice summaries; optional `topicId`, `difficulty` |
| GET | `/api/coding-problems/{id}` | STUDENT | Practice problem and visible samples |
| GET | `/api/admin/coding-problems` | ADMIN | All summaries |
| GET | `/api/admin/coding-problems/topics` | ADMIN | Coding topics |
| GET | `/api/admin/coding-problems/{id}` | ADMIN | Editable full form |
| POST | `/api/admin/coding-problems` | ADMIN | Create problem |
| PUT | `/api/admin/coding-problems/{id}` | ADMIN | Replace problem and test cases |

Create/update form:

```json
{
  "topicId": "<uuid>",
  "title": "Two Sum",
  "statement": "Problem statement",
  "constraints": "Constraints",
  "difficulty": "EASY",
  "timeLimitMs": 2000,
  "memoryLimitMb": 256,
  "active": true,
  "visibility": "BOTH",
  "cases": [
    { "input": "5 9\n4 13 7 5 1\n", "expectedOutput": "0 3", "hidden": false },
    { "input": "2 12\n6 6\n", "expectedOutput": "0 1", "hidden": true }
  ]
}
```

An active problem needs at least one visible and one hidden case. Test input/output is limited to 64 KiB.

## Practice coding execution

Source: `CodingPracticeController.java`, `CodingPracticeService.java`, `PistonRunner.java`

| Method | Path | Access | Body | Purpose |
| --- | --- | --- | --- | --- |
| POST | `/api/coding/run` | STUDENT | `problemId`, `sourceCode`, `language` | Visible sample run |
| POST | `/api/coding/submit` | STUDENT | `problemId`, `sourceCode`, `language` | Judge all cases and save submission |
| GET | `/api/submissions?problemId=<uuid>` | STUDENT | — | Up to 100 recent submissions |

`language` values:

- `PYTHON`
- `JAVA`
- `CPP`

Result shape:

```json
{
  "verdict": "ACCEPTED",
  "testsPassed": 3,
  "testsTotal": 3,
  "samples": [
    { "sortOrder": 1, "verdict": "ACCEPTED", "output": "0 3" }
  ],
  "runtimeMs": 12,
  "compileOutput": null
}
```

Possible verdicts include `ACCEPTED`, `WRONG_ANSWER`, `TIME_LIMIT_EXCEEDED`, `RUNTIME_ERROR`, `COMPILE_ERROR`.

## Exam coding allocation

Source: `CodingExamController.java`

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/admin/coding-exams` | ADMIN | Exams eligible for new coding allocation |
| PUT | `/api/admin/exams/{examId}/coding-problems/{problemId}` | ADMIN | Set/change maximum marks |
| GET | `/api/attempts/{attemptId}/coding` | STUDENT | Problem scores |
| GET | `/api/attempts/{attemptId}/coding/{problemId}` | STUDENT | Problem and visible samples |
| GET | `/api/attempts/{attemptId}/coding/{problemId}/history` | STUDENT | Attempt/problem submission history |
| POST | `/api/attempts/{attemptId}/coding/{problemId}/run` | STUDENT | Run visible samples |
| POST | `/api/attempts/{attemptId}/coding/{problemId}/submit` | STUDENT | Submit hidden and visible grading |

Allocation body:

```json
{ "maxMarks": 12 }
```

Exam run/submit body:

```json
{ "sourceCode": "# source", "language": "PYTHON" }
```

Exam submission checks attempt ownership, active coding timer, matching allocation and active/assessment-visible problem. Practice-only/assessment-only visibility rules are enforced.

## Staff assessment creation

Source: `StaffAssessmentController.java`

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/staff/assessments/bank` | ADMIN/INTERVIEWER | Aptitude/coding/topic bank |
| POST | `/api/staff/assessments` | ADMIN/INTERVIEWER | Create assigned combined assessment |

Create body fields:

- `title`
- `durationMinutes`
- `codingDurationMinutes` optional
- `studentIds`
- `aptitudeIds`
- `codingIds`
- `codingMarks` optional UUID-to-mark map
- `customAptitude`
- `customCoding`

MCQ custom aptitude uses `2–8` options and one-based `correctOption`. Fill-in custom aptitude uses `options: []` and `correctText`.

## Health and diagnostics

| URL | Access | Result |
| --- | --- | --- |
| `/gateway-health` | Public gateway | Plain `ok` |
| `/actuator/health` | Direct core | Spring Actuator health |
| `/health` | Direct core controller | Core health |
| `/health` | Realtime 4000 | JSON and Redis status |
| `/whoami` | Realtime bearer | Principal |
| `/admin-ping` | Realtime ADMIN bearer | `{ "ok": true }` |
| `/health` | ML 8000 | ML health |
| `/socket.io/*` | Socket.IO | Authenticated realtime namespace |

## Socket.IO

Connect with:

```javascript
io("http://localhost:8088", {
  auth: { token: accessToken },
});
```

Implemented event:

- `whoami`, acknowledgement callback returns `{ userId, role }`

The socket closes if the token expires.
