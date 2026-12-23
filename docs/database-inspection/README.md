# PrepPilot PostgreSQL inspection

Local database snapshot · 6 December 2026 · PostgreSQL 16.16

## Summary

The running PrepPilot database has **16 tables, 2 views, and 23 enforced foreign keys** in the `public` schema. The aptitude and coding banks are populated with **250 aptitude questions and 21 coding problems**. At inspection time, the database had **10 exams and zero exam attempts, code submissions, or saved student profiles**.

The schema supports authentication, campus profiles, résumé PDF uploads, aptitude, coding, and staff-assigned assessments. A company catalog, saved company recommendations, and interview sessions or results are absent from the live schema. Flyway recorded **17 successful migrations**, through version **15**.

Open the [complete ER diagram](preppilot-erd.svg) and the [schema-only SQL export](preppilot-schema.sql). The [editable diagram source](preppilot-erd.dot) is available for Graphviz.

## Running database and DBeaver

| Setting | Verified value |
| --- | --- |
| Docker Compose project and service | `preppilot` / `postgres` |
| Container and image | `preppilot-postgres-1` / `postgres:16`, healthy at inspection |
| Database and user | `preppilot` / `preppilot` |
| Application schema | `public` |
| Address from Windows or DBeaver | `127.0.0.1:5432` |
| Address from another PrepPilot container | `postgres:5432` |
| JDBC URL for DBeaver | `jdbc:postgresql://127.0.0.1:5432/preppilot` |
| Persistent Docker volume | `preppilot_pgdata` |
| Connection config | `DB_NAME`, `DB_USER`, and `DB_PASSWORD` in the repo-root `.env`. The root Compose file publishes port 5432. |

1. Keep Docker Desktop and the PrepPilot `postgres` container running.
2. In DBeaver, choose **New Database Connection**, select **PostgreSQL**, and choose **Next**.
3. Enter host `127.0.0.1`, port `5432`, database `preppilot`, and username `preppilot`. Enter your currently working PostgreSQL password privately in the password field. There is no SSH tunnel for this local connection.
4. Choose **Test Connection**. If prompted to download the PostgreSQL driver, accept the driver download and test again. Choose **Finish** when the connection succeeds.
5. In Database Navigator, expand **Schemas → public → Tables** or **Views**. Expand a table to find its columns and constraints. For read-only SQL inspection, open the editor, run `BEGIN READ ONLY;`, run your `SELECT` statements in that transaction, and finish with `ROLLBACK;`.

If DBeaver reports a connection refusal, check that the container is running and that you entered the Windows port **5432**. If PostgreSQL rejects the password, check the password currently assigned to the database role. Changing `.env` does not change the password already stored in an existing PostgreSQL volume. The settings above were tested successfully over TCP using `psql`. [Official DBeaver PostgreSQL connection guide](https://dbeaver.com/docs/dbeaver/Database-driver-PostgreSQL/).

## Tables, views, and exact record counts

A **table** stores rows. A **view** is a saved query that shows derived rows. The two view counts below are shown separately from the 16 stored tables. Each count is an exact number from the same read-only database snapshot.

| Relation | Kind | Module | Rows | What it does |
| --- | --- | --- | ---: | --- |
| `app_users` | Table | Authentication | 4 | One row per login account. Stores identity, role, enabled and verified flags, and the password hash. |
| `otp_codes` | Table | Authentication | 2 | One issued email-verification or password-reset code. Stores a hash, expiry, retry count, and consumption time. |
| `student_profiles` | Table | Profiles and résumé uploads | 0 | One profile per user. Stores education and placement preferences, plus uploaded résumé PDF and photo bytes. |
| `completed_student_profiles` | View | Profiles · view | 0 | Returns the user IDs of profiles that meet the campus completion rules. |
| `topics` | Table | Shared content | 46 | Groups aptitude questions and coding problems by topic and category. |
| `questions` | Table | Aptitude | 250 | Stores question content, difficulty, tags, and answer or explanation metadata. |
| `question_options` | Table | Aptitude | 1,000 | Stores the ordered choices for multiple-choice questions and flags the correct choice. |
| `exams` | Table | Aptitude and assessments | 10 | Defines timed tests and private practice quizzes. Stores publication, assignment, and section timer settings. |
| `exam_questions` | Table | Aptitude and assessments | 250 | Places an aptitude question into an exam and records its position. |
| `exam_student_assignments` | Table | Assessments | 0 | Links students to assigned exams and records the staff user who assigned them, when present. |
| `exam_attempts` | Table | Aptitude and assessments | 0 | Tracks one student's attempt at an exam, including status, deadlines, completion, and final score. |
| `attempt_answers` | Table | Aptitude and assessments | 0 | Tracks per-question progress for an attempt. Can store a chosen option, a typed answer, and a review flag. |
| `coding_problems` | Table | Coding | 21 | Stores coding prompts, difficulty, resource limits, and practice or assessment visibility. |
| `test_cases` | Table | Coding | 63 | Stores a coding problem's sample or hidden input and expected output in order. |
| `exam_coding_problems` | Table | Coding and assessments | 0 | Places a coding problem in an exam and sets the maximum marks for it. |
| `code_submissions` | Table | Coding and assessments | 0 | Stores a submitted solution and its judging result. An exam attempt is optional, so this table also holds practice submissions. |
| `coding_attempt_best_marks` | View | Coding and assessments · view | 0 | Shows the maximum awarded marks for each attempt and coding problem from its saved submissions. |
| `flyway_schema_history` | Table | Database maintenance | 17 | Records the version, order, and result of schema migrations run by Flyway. |

The résumé upload belongs to `student_profiles.resume_pdf`. The live database has no separate résumé table for structured résumé drafts or analysis. The `INTERVIEWER` role is a value in `app_users.role`, used for staff access. There is no persisted interview feature in this schema.

## How tables are connected

A **primary key (PK)** uniquely identifies a row. A **foreign key (FK)** links a row to a parent row and is enforced by PostgreSQL. A **composite key** uses more than one column together. In the [ER diagram](preppilot-erd.svg), a solid arrow points from an FK field to its parent key. Dashed arrows show where the two views read their data.

| Area | Relationship in plain English |
| --- | --- |
| Accounts and profiles | One account can have zero or one student profile because `student_profiles.user_id` is both its PK and an FK to `app_users.id`. One account can have many OTP records. The profile-completion view filters the profile table. |
| Authors and topics | One topic can group many questions or coding problems. An account can author many questions or problems. The author fields are optional. |
| Aptitude questions | A question can have multiple ordered options. The database permits at most one option flagged correct. The selected option link on `attempt_answers` uses both question ID and option ID, so an option must belong to the question when a selection is present. With no selected option, the composite FK does not enforce the question ID by itself. There is no separate `attempt_answers.question_id` FK to `questions`. |
| Exam content | An exam can contain many questions and coding problems, and the same bank item can appear in several exams. `exam_questions` and `exam_coding_problems` store these links. An exam may have a private owner account. |
| Exam assignments | Many exams can be assigned to many students through `exam_student_assignments`. Its two-column PK prevents assigning the same student to the same exam twice. The optional `assigned_by` points to another account. |
| Attempts and answers | An exam can have attempts from many students. The unique pair `(exam_id, student_id)` permits one attempt per student and exam. Each attempt can track multiple answers, with one row per attempt and question. |
| Coding execution and marks | One coding problem has many test cases and can receive many submissions. Each submission belongs to one account and one problem. A nullable attempt link connects an assessment submission to its exam attempt, while practice submissions leave that link empty. The best-marks view groups assessment submissions by attempt and problem. |
| Flyway | The migration history is independent of the application tables. |

## Full column and key dictionary

PostgreSQL types are shown exactly as reported by the live catalog. A required column has a `NOT NULL` rule. Nullable columns may be empty. `uuid` is an ID, `bytea` holds binary files, and `numeric(p,s)` stores exact decimals with up to `p` total digits and `s` decimal digits. The schema export also includes defaults, check constraints, indexes, and delete rules.

### `app_users`

**Primary key:** `id`

A unique index keeps email addresses unique regardless of letter case.

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `email` | `character varying(255)` | Yes |
| `password_hash` | `character varying(100)` | Yes |
| `full_name` | `character varying(120)` | Yes |
| `role` | `character varying(20)` | Yes |
| `enabled` | `boolean` | Yes |
| `created_at` | `timestamp with time zone` | Yes |
| `updated_at` | `timestamp with time zone` | Yes |
| `email_verified` | `boolean` | Yes |

### `otp_codes`

**Primary key:** `id`

**Foreign keys**

- (`user_id`) → `public.app_users` (`id`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `user_id` | `uuid` | Yes |
| `purpose` | `character varying(30)` | Yes |
| `code_hash` | `character varying(100)` | Yes |
| `expires_at` | `timestamp with time zone` | Yes |
| `attempts` | `integer` | Yes |
| `consumed_at` | `timestamp with time zone` | No |
| `created_at` | `timestamp with time zone` | Yes |

### `student_profiles`

**Primary key:** `user_id`

**Foreign keys**

- (`user_id`) → `public.app_users` (`id`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `user_id` | `uuid` | Yes |
| `branch` | `character varying(80)` | No |
| `graduation_year` | `integer` | No |
| `cgpa` | `numeric(4,2)` | No |
| `target_company_type` | `character varying(30)` | No |
| `updated_at` | `timestamp with time zone` | Yes |
| `roll_number` | `character varying(64)` | No |
| `tenth_marks` | `numeric(5,2)` | No |
| `twelfth_marks` | `numeric(5,2)` | No |
| `resume_pdf` | `bytea` | No |
| `photo` | `bytea` | No |
| `photo_type` | `character varying(20)` | No |

### `completed_student_profiles`

**Primary key:** None. This is a view.

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `user_id` | `uuid` | View column |

### `topics`

**Primary key:** `id`

A unique index keeps topic names unique regardless of letter case.

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `name` | `character varying(100)` | Yes |
| `category` | `character varying(20)` | Yes |
| `description` | `text` | No |
| `created_at` | `timestamp with time zone` | Yes |
| `updated_at` | `timestamp with time zone` | Yes |

### `questions`

**Primary key:** `id`

**Foreign keys**

- (`created_by`) → `public.app_users` (`id`).
- (`topic_id`) → `public.topics` (`id`).

**Other unique constraints:** (`source_key`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `topic_id` | `uuid` | Yes |
| `statement` | `text` | Yes |
| `difficulty` | `character varying(10)` | Yes |
| `explanation` | `text` | No |
| `active` | `boolean` | Yes |
| `created_by` | `uuid` | No |
| `created_at` | `timestamp with time zone` | Yes |
| `updated_at` | `timestamp with time zone` | Yes |
| `source_key` | `character varying(100)` | No |
| `tags` | `text[]` | Yes |
| `correct_text` | `character varying(500)` | No |
| `company` | `character varying(100)` | No |

### `question_options`

**Primary key:** `id`

**Foreign keys**

- (`question_id`) → `public.questions` (`id`).

**Other unique constraints:** (`question_id`, `sort_order`); (`question_id`, `id`).

A filtered unique index permits at most one correct option per question.

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `question_id` | `uuid` | Yes |
| `sort_order` | `integer` | Yes |
| `body` | `text` | Yes |
| `is_correct` | `boolean` | Yes |

### `exams`

**Primary key:** `id`

**Foreign keys**

- (`owner_id`) → `public.app_users` (`id`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `title` | `character varying(200)` | Yes |
| `duration_seconds` | `integer` | Yes |
| `published` | `boolean` | Yes |
| `owner_id` | `uuid` | No |
| `assigned_only` | `boolean` | Yes |
| `coding_duration_seconds` | `integer` | Yes |

### `exam_questions`

**Primary key:** `id`

**Foreign keys**

- (`exam_id`) → `public.exams` (`id`).
- (`question_id`) → `public.questions` (`id`).

**Other unique constraints:** (`exam_id`, `question_id`); (`exam_id`, `sort_order`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `exam_id` | `uuid` | Yes |
| `question_id` | `uuid` | Yes |
| `sort_order` | `integer` | Yes |

### `exam_student_assignments`

**Primary key:** `exam_id`, `student_id`

**Foreign keys**

- (`assigned_by`) → `public.app_users` (`id`).
- (`exam_id`) → `public.exams` (`id`).
- (`student_id`) → `public.app_users` (`id`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `exam_id` | `uuid` | Yes |
| `student_id` | `uuid` | Yes |
| `assigned_by` | `uuid` | No |

### `exam_attempts`

**Primary key:** `id`

**Foreign keys**

- (`exam_id`) → `public.exams` (`id`).
- (`student_id`) → `public.app_users` (`id`).

**Other unique constraints:** (`exam_id`, `student_id`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `exam_id` | `uuid` | Yes |
| `student_id` | `uuid` | Yes |
| `started_at` | `timestamp with time zone` | Yes |
| `expires_at` | `timestamp with time zone` | Yes |
| `finalized_at` | `timestamp with time zone` | No |
| `status` | `character varying(20)` | Yes |
| `score` | `numeric` | No |
| `aptitude_finished_at` | `timestamp with time zone` | No |
| `coding_expires_at` | `timestamp with time zone` | No |

### `attempt_answers`

**Primary key:** `id`

**Foreign keys**

- (`attempt_id`) → `public.exam_attempts` (`id`).
- (`question_id`, `selected_option_id`) → `public.question_options` (`question_id`, `id`) as one composite key.

**Other unique constraints:** (`attempt_id`, `question_id`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `attempt_id` | `uuid` | Yes |
| `question_id` | `uuid` | Yes |
| `selected_option_id` | `uuid` | No |
| `marked_for_review` | `boolean` | Yes |
| `answer_text` | `character varying(500)` | No |

### `coding_problems`

**Primary key:** `id`

**Foreign keys**

- (`created_by`) → `public.app_users` (`id`).
- (`topic_id`) → `public.topics` (`id`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `topic_id` | `uuid` | Yes |
| `title` | `character varying(200)` | Yes |
| `statement` | `text` | Yes |
| `constraints_text` | `text` | No |
| `difficulty` | `character varying(10)` | Yes |
| `time_limit_ms` | `integer` | Yes |
| `memory_limit_mb` | `integer` | Yes |
| `active` | `boolean` | Yes |
| `created_by` | `uuid` | No |
| `created_at` | `timestamp with time zone` | Yes |
| `updated_at` | `timestamp with time zone` | Yes |
| `visibility` | `character varying(20)` | Yes |
| `company` | `character varying(100)` | No |

### `test_cases`

**Primary key:** `id`

**Foreign keys**

- (`problem_id`) → `public.coding_problems` (`id`).

**Other unique constraints:** (`problem_id`, `sort_order`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `problem_id` | `uuid` | Yes |
| `sort_order` | `integer` | Yes |
| `input_data` | `text` | Yes |
| `expected_output` | `text` | Yes |
| `is_hidden` | `boolean` | Yes |

### `exam_coding_problems`

**Primary key:** `exam_id`, `problem_id`

**Foreign keys**

- (`exam_id`) → `public.exams` (`id`).
- (`problem_id`) → `public.coding_problems` (`id`).

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `exam_id` | `uuid` | Yes |
| `problem_id` | `uuid` | Yes |
| `max_marks` | `integer` | Yes |

### `code_submissions`

**Primary key:** `id`

**Foreign keys**

- (`attempt_id`) → `public.exam_attempts` (`id`).
- (`problem_id`) → `public.coding_problems` (`id`).
- (`user_id`) → `public.app_users` (`id`).

PostgreSQL generates `awarded_marks` from the test counts and maximum marks. Practice submissions have no exam attempt or maximum marks.

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `id` | `uuid` | Yes |
| `user_id` | `uuid` | Yes |
| `problem_id` | `uuid` | Yes |
| `language` | `text` | Yes |
| `source_code` | `text` | Yes |
| `verdict` | `text` | Yes |
| `tests_passed` | `integer` | Yes |
| `tests_total` | `integer` | Yes |
| `created_at` | `timestamp with time zone` | Yes |
| `runtime_ms` | `integer` | No |
| `compile_output` | `text` | No |
| `attempt_id` | `uuid` | No |
| `max_marks` | `integer` | No |
| `awarded_marks` | `numeric` | Generated |

### `coding_attempt_best_marks`

**Primary key:** None. This is a view.

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `attempt_id` | `uuid` | View column |
| `problem_id` | `uuid` | View column |
| `awarded_marks` | `numeric` | View column |

### `flyway_schema_history`

**Primary key:** `installed_rank`

| Column | PostgreSQL type | Required by the table? |
| --- | --- | --- |
| `installed_rank` | `integer` | Yes |
| `version` | `character varying(50)` | No |
| `description` | `character varying(200)` | Yes |
| `type` | `character varying(20)` | Yes |
| `script` | `character varying(1000)` | Yes |
| `checksum` | `integer` | No |
| `installed_by` | `character varying(100)` | Yes |
| `installed_on` | `timestamp without time zone` | Yes |
| `execution_time` | `integer` | Yes |
| `success` | `boolean` | Yes |

## Flyway migration history

All 17 rows are successful SQL migrations. The highest applied version is **15**. There is no V2 entry, and the current checkout also has no V2 script. A numbering gap by itself is not a failed migration. The timestamps below are recorded by Flyway in a PostgreSQL `timestamp without time zone` column.

| Rank | Version | Script | Recorded install time | Duration (ms) | Checksum | Result |
| ---: | --- | --- | --- | ---: | ---: | --- |
| 1 | 1 | `V1__create_users_and_profiles.sql` | 2026-12-05 16:05:04.873412 | 52 | 462735295 | Success |
| 2 | 3 | `V3__add_email_otp.sql` | 2026-12-05 16:05:04.977707 | 21 | -169328935 | Success |
| 3 | 4 | `V4__create_content_tables.sql` | 2026-12-05 16:05:05.038264 | 168 | -1314135276 | Success |
| 4 | 5 | `V5__seed_starter_topics.sql` | 2026-12-05 16:05:05.241501 | 8 | 1959999387 | Success |
| 5 | 5.1 | `V5_1__coding_practice.sql` | 2026-12-05 16:05:05.27678 | 35 | -1152977566 | Success |
| 6 | 5.2 | `V5_2__code_execution_details.sql` | 2026-12-05 18:31:08.362131 | 50 | 8012272 | Success |
| 7 | 5.3 | `V5_3__coding_exam_marks.sql` | 2026-12-05 18:31:08.467766 | 134 | -213602218 | Success |
| 8 | 6 | `V6__create_aptitude_exam_tables.sql` | 2026-12-05 18:31:08.657314 | 78 | 1200156560 | Success |
| 9 | 7 | `V7__track_aptitude_question_progress.sql` | 2026-12-05 18:31:08.767835 | 6 | -122229915 | Success |
| 10 | 8 | `V8__import_aptitude_practice_tests.sql` | 2026-12-05 18:31:08.793548 | 181 | -1074013026 | Success |
| 11 | 9 | `V9__add_private_aptitude_practice_exams.sql` | 2026-12-05 18:31:09.331409 | 9 | -1913187215 | Success |
| 12 | 10 | `V10__integrate_exam_marks.sql` | 2026-12-05 18:31:09.366806 | 39 | 773877521 | Success |
| 13 | 11 | `V11__coding_problem_visibility.sql` | 2026-12-05 18:31:09.436245 | 8 | -301229178 | Success |
| 14 | 12 | `V12__student_profiles_and_assigned_assessments.sql` | 2026-12-05 18:31:09.46059 | 33 | 197306549 | Success |
| 15 | 13 | `V13__aptitude_fill_in_answers.sql` | 2026-12-05 18:31:09.510484 | 12 | -317111266 | Success |
| 16 | 14 | `V14__seed_twenty_coding_problems.sql` | 2026-12-05 18:31:09.542942 | 13 | -601033836 | Success |
| 17 | 15 | `V15__separate_assessment_section_timers.sql` | 2026-12-05 18:31:09.575031 | 9 | -733356091 | Success |

## Missing storage for upcoming modules

These are proposed table names and responsibilities. Start with the storage needed for the first release and add optional tables only if the product requires those features.

| Module | Proposed table | What it would store or link |
| --- | --- | --- |
| Company recommendations | `companies` | A stable ID and a display name for each company. Today, question and problem records can carry free-text company labels, and profiles can store a target company type. Those fields do not identify a canonical company. |
| Company recommendations | `company_roles` or `company_requirements` | Criteria for a role or placement drive, such as department, graduation year, skills, or academic thresholds, linked to a company. |
| Company recommendations | `student_company_recommendations` | Saved recommendations for each student and company or role, including a score, explanation, creation time, and rules or model version. This table is needed if recommendations must be saved or audited. |
| AI interviews | `ai_interview_sessions` | One session per interview, linked to the student account. Stores target role, status, and timing. |
| AI interviews | `ai_interview_turns` | Ordered prompts and answers for a session, if the product needs conversation history. |
| AI interviews | `ai_interview_evaluations` | Per-session scores, feedback, rubric version, and model version, if results need to be revisited or compared. |
| AI interviews | `ai_interview_question_bank` | Optional curated interview prompts by topic and difficulty if the project needs reusable questions. |

Reuse `app_users` and `student_profiles` for student identity and education. Use aptitude and coding records as evidence when the recommendation design calls for it. A structured résumé or skills model would be a separate design choice. The current PDF upload does not provide structured skill data.

## Source and export scope

The running `preppilot` database is the source for this report. The inventory used PostgreSQL's `pg_class`, `pg_namespace`, `pg_attribute`, and `pg_constraint` catalogs. Exact `COUNT(*)` queries and the Flyway history were read in a single repeatable-read, read-only transaction. The report excludes PostgreSQL system catalogs from the application inventory and covers the application database only, not other databases in the container.

The [SQL export](preppilot-schema.sql) was captured directly from the running service using `pg_dump --schema-only --no-owner --no-privileges`. It includes the structure of the 16 tables and two views, the installed application extension definition, indexes, and constraints. Ownership and grants are omitted for portability. Table data, PostgreSQL role credentials, tokens, and uploaded files are excluded. The SQL is a reference and is not meant to be run against the existing PrepPilot database.
