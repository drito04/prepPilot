# Database Documentation

**Documentation date:** 2026-12-06
**Database:** PostgreSQL 16
**Schema ownership:** Core Spring service
**Schema creation:** Flyway migrations in `core-service/src/main/resources/db/migration/`

## Migration history

| Migration | Change |
| --- | --- |
| V1 | Users, basic student profiles, pgcrypto |
| V3 | Email verification and OTP |
| V4 | Topics, aptitude/coding questions, options, test cases |
| V5 | Starter topics; practice submissions; execution details; coding marks |
| V6 | Shared exams, exam questions, exam attempts |
| V7 | Mark-for-review on attempt answers |
| V8 | Aptitude practice test import |
| V9 | Private/practice-owned exams |
| V10 | Exam/attempt foreign keys and numeric attempt score |
| V11 | Coding problem visibility |
| V12 | Campus documents/marks and assigned-only student assessments |
| V13 | Fill-in aptitude answers and company fields |
| V14 | Seed twenty coding problems |
| V15 | Independent aptitude/coding section timers |
| V16 | Clerk user ID and nullable password hashes |
| V17 | Two Sum coding problem and test cases |

## Entity relationship diagram

```mermaid
erDiagram
    APP_USERS ||--o| STUDENT_PROFILES : has
    APP_USERS ||--o{ OTP_CODES : receives
    APP_USERS ||--o{ EXAMS : owns
    APP_USERS ||--o{ CODING_PROBLEMS : creates
    APP_USERS ||--o{ QUESTIONS : creates
    APP_USERS ||--o{ EXAM_ATTEMPTS : attempts
    APP_USERS ||--o{ CODE_SUBMISSIONS : submits
    APP_USERS ||--o{ EXAM_STUDENT_ASSIGNMENTS : assigned

    TOPICS ||--o{ QUESTIONS : groups
    TOPICS ||--o{ CODING_PROBLEMS : groups
    QUESTIONS ||--o{ QUESTION_OPTIONS : provides
    QUESTIONS ||--o{ EXAM_QUESTIONS : included_in
    CODING_PROBLEMS ||--o{ TEST_CASES : has
    CODING_PROBLEMS ||--o{ EXAM_CODING_PROBLEMS : allocated_to
    CODING_PROBLEMS ||--o{ CODE_SUBMISSIONS : graded_by

    EXAMS ||--o{ EXAM_QUESTIONS : contains
    EXAMS ||--o{ EXAM_CODING_PROBLEMS : contains
    EXAMS ||--o{ EXAM_ATTEMPTS : attempted
    EXAMS ||--o{ EXAM_STUDENT_ASSIGNMENTS : assigned
    EXAM_ATTEMPTS ||--o{ ATTEMPT_ANSWERS : has
    EXAM_ATTEMPTS o|--o{ CODE_SUBMISSIONS : contains

    APP_USERS {
        uuid id PK
        varchar email
        varchar password_hash
        varchar full_name
        varchar role
        varchar clerk_user_id
        boolean enabled
        boolean email_verified
    }
    STUDENT_PROFILES {
        uuid user_id PK_FK
        varchar branch
        numeric cgpa
        varchar roll_number
        numeric tenth_marks
        numeric twelfth_marks
        bytea resume_pdf
        bytea photo
    }
    OTP_CODES {
        uuid id PK
        uuid user_id FK
        varchar purpose
        varchar code_hash
        timestamptz expires_at
    }
    TOPICS {
        uuid id PK
        varchar name
        varchar category
    }
    QUESTIONS {
        uuid id PK
        uuid topic_id FK
        text statement
        varchar difficulty
        text correct_text
        varchar company
    }
    QUESTION_OPTIONS {
        uuid id PK
        uuid question_id FK
        integer sort_order
        text body
        boolean is_correct
    }
    CODING_PROBLEMS {
        uuid id PK
        uuid topic_id FK
        varchar title
        varchar difficulty
        varchar visibility
        boolean active
    }
    TEST_CASES {
        uuid id PK
        uuid problem_id FK
        integer sort_order
        text input_data
        text expected_output
        boolean is_hidden
    }
    EXAMS {
        uuid id PK
        varchar title
        integer duration_seconds
        integer coding_duration_seconds
        uuid owner_id FK
        boolean published
        boolean assigned_only
    }
    EXAM_QUESTIONS {
        uuid id PK
        uuid exam_id FK
        uuid question_id FK
        integer sort_order
    }
    EXAM_CODING_PROBLEMS {
        uuid exam_id PK_FK
        uuid problem_id PK_FK
        integer max_marks
    }
    EXAM_STUDENT_ASSIGNMENTS {
        uuid exam_id PK_FK
        uuid student_id PK_FK
        uuid assigned_by FK
    }
    EXAM_ATTEMPTS {
        uuid id PK
        uuid exam_id FK
        uuid student_id FK
        timestamptz started_at
        timestamptz expires_at
        timestamptz aptitude_finished_at
        timestamptz coding_expires_at
        varchar status
        numeric score
    }
    ATTEMPT_ANSWERS {
        uuid id PK
        uuid attempt_id FK
        uuid question_id FK
        uuid selected_option_id
        varchar answer_text
        boolean marked_for_review
    }
    CODE_SUBMISSIONS {
        uuid id PK
        uuid user_id FK
        uuid problem_id FK
        uuid attempt_id FK
        text language
        text source_code
        varchar verdict
        integer tests_passed
        integer tests_total
        integer max_marks
        numeric awarded_marks
    }
```

The generated visual source is also retained at [database-inspection/preppilot-erd.dot](database-inspection/preppilot-erd.dot) and [preppilot-erd.svg](database-inspection/preppilot-erd.svg).

## Core tables

### Identity and profiles

- `app_users`: UUID, case-insensitive unique email, optional password hash, name, role, enabled flag, verification flag and Clerk ID.
- `otp_codes`: hashed six-digit OTP, purpose, expiry, attempt count and consumption.
- `student_profiles`: one row per user; basic and campus placement fields; resume/photo blob values.
- `completed_student_profiles`: view requiring branch, CGPA, roll number, 10th/12th marks, resume and photo.

### Content

- `topics`: unique case-insensitive name and category.
- `questions`: authored aptitude content, difficulty, active flag and optional fill-in/correct company/tag metadata.
- `question_options`: MCQ options with unique order and at-most-one-correct database index.
- `coding_problems`: title, statement, constraints, difficulty, limits, active state, visibility and company.
- `test_cases`: ordered input/output with hidden flag.

### Assessments

- `exams`: title, aptitude duration, coding duration, published/private/assigned flags and owner.
- `exam_questions`: ordered aptitude links.
- `exam_coding_problems`: allocated coding problem and maximum marks.
- `exam_student_assignments`: student-specific assignment.
- `exam_attempts`: student attempt, aptitude expiry, coding expiry, status and total score.
- `attempt_answers`: selected option or fill-in answer and review flag.

### Results

- `code_submissions`: practice or assessment submission; runtime; compile output; pass counts; verdict; optional attempt/max marks.
- `coding_attempt_best_marks`: view exposing the maximum awarded marks by attempt/problem.

## Important constraints

- User role: `STUDENT`, `INTERVIEWER`, `ADMIN`.
- Topic category: `QUANT`, `LOGICAL`, `VERBAL`, `TECHNICAL`, `CODING`.
- Difficulty: `EASY`, `MEDIUM`, `HARD`.
- Coding visibility: `PRACTICE`, `ASSESSMENT_ONLY`, `BOTH`.
- Attempt status: `IN_PROGRESS`, `SUBMITTED`, `EXPIRED`.
- `exam_attempts` uses a uniqueness constraint on `(exam_id, student_id)`.
- Submitted/exired attempts require finalization and a non-negative score.
- `code_submissions` guarantees pass count does not exceed total.
- The generated `awarded_marks` equals rounded `(max_marks * tests_passed / tests_total)`.
- `attempt_answers` allows one of `selected_option_id` or `answer_text`, not both.
- Clerk users require either a password hash or Clerk user ID.

## Seeding

### Flyway SQL seed

- V5 seeds starter topics and/or starter coding content.
- V8 imports aptitude practice tests.
- V14 seeds twenty coding problems.
- V17 seeds Two Sum and six test cases.

### Application seeder

`DataSeeder` reads `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_INTERVIEWER_EMAIL` and `SEED_INTERVIEWER_PASSWORD`. It is disabled entirely in Clerk mode. It skips blank values or passwords under eight characters and never overwrites an existing account.

## Test database

Core tests use `TEST_DB_URL`, defaulting to `jdbc:postgresql://localhost:5432/preppilot_test`. The test database must not be a production database.
