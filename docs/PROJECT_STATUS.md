# Project Status

**Status date:** 2026-12-06
**Branch:** `develop`
**Checked-in HEAD:** `82a89f7`
**Working state:** Uncommitted implementation/documentation changes present

## Executive summary

PrepPilot has a working Docker Compose application with:

- Legacy JWT and optional Clerk authentication
- Student and staff role routing
- Aptitude practice and timed exams
- Combined aptitude/coding assessments
- Coding problem bank and Piston grading
- Student campus profiles and uploads
- Staff/student assignment workflows
- Realtime authenticated health/Socket.IO diagnostics
- A FastAPI health-only ML service

The application is suitable for a team demo and continued feature development, but live interview, group discussion and ML readiness prediction are not implemented.

## Verification summary

| Area | Status | Evidence |
| --- | --- | --- |
| Docker stack | Verified | Main Compose services reached healthy state |
| Gateway/core/realtime/ML health | Verified | 200 responses in local verification |
| Frontend tests | Passed | 21 files, 86 tests |
| Frontend build | Passed | `npm run build` |
| Realtime tests | Passed | 3 files, 32 tests |
| Core tests | Passed | 50 tests |
| Piston execution | Needs separate startup | Piston not in main Compose stack |
| End-to-end Clerk | Partially verified | Unit/config tests exist; real Clerk instance not configured |

## Implemented features

| Feature | Status | Source |
| --- | --- | --- |
| Legacy registration, OTP, login, reset | Completed | `AuthController`, `AuthService` |
| Clerk browser/backend integration | Implemented, not credential-verified | `ClerkAuthProvider`, `ClerkIdentity`, V16 |
| Roles and route guards | Completed | `roles.ts`, `RequireAuth.tsx`, `SecurityConfig.java` |
| Basic student profile | Completed | `ProfileController`, `ProfileService` |
| Campus profile/uploads | Completed | `CampusProfileController`, V12 |
| Student dashboard | Implemented | `StudentDashboard.tsx` |
| Landing page | Implemented | `LandingPage.tsx`, `landing/*` |
| Aptitude practice | Completed | aptitude controller/service |
| Published aptitude tests | Completed | seeded exams and migration |
| Staff combined assessment creation | Completed | `StaffAssessmentController` |
| Student assigned-exam filtering | Completed | `AptitudeExamService` |
| Timed aptitude lifecycle | Completed | V15 and aptitude service |
| Coding practice problem bank | Completed | coding bank controller/repository |
| Monaco/textarea editor | Completed | `SolutionEditor.tsx` |
| Python/Java/C++ Piston execution | Implemented | `PistonRunner`, language enum |
| Resizable coding workspace | Completed in uncommitted work | `PracticePage.tsx`, `index.css` |
| Coding bank admin CRUD | Completed | `CodingProblemBankController` |
| Coding problem visibility | Completed | V11, bank controller/service |
| Exam coding allocation | Completed | `CodingExamController` |
| Coding submissions/history/marks | Completed | coding service and V5/V10 |
| Realtime Socket.IO auth | Implemented | realtime auth/socket modules |
| Mailpit email testing | Implemented | Docker compose |

## Partially implemented or unverified

### Clerk

- Backend linking, account refresh and session endpoints exist.
- New Clerk users become students.
- Existing users require manual `clerk_user_id` linking.
- Staff role assignment requires database updates.
- A real Clerk instance and end-to-end browser login were not verified during this audit.

### Coding execution

- Piston is implemented and can be started separately.
- The Docker application references Piston through `host.docker.internal:2000`.
- The language setup scripts exist.
- Judge0 is configured as an optional Compose profile but is not the active Piston implementation.

### Realtime

- HTTP auth diagnostics and a basic `whoami` socket event exist.
- Redis-backed feature rooms, exam events and notifications are not implemented.
- The code includes Redis health support, not application-level Redis pub/sub workflows.

### Coding bank

- 250 coding tasks are planned in CSV/Markdown.
- V14/V17 currently seed a limited live set rather than the entire 250-task outline.
- Peer-solutions tab is placeholder text.

### Landing/dashboard

- Implemented UI components exist.
- Business KPI/readiness values may be static or derived locally; do not describe them as ML output.

## Pending or placeholder features

The repository explicitly contains placeholders or pending work for:

- Live interviews
- Group discussions
- ML-generated Placement Readiness Score
- Readiness prediction API/model
- Peer solutions
- Socket.IO rooms/chat/signaling/notifications
- Complete 250-problem bank population
- Published assessment snapshots/versioning
- Refresh tokens

No source implementation was found for the live interview, group discussion or readiness-score features.

## Known technical debt and risks

1. Many stateful coding/assessment workflows depend on server deadlines and database timestamps but frontend countdown state should remain an enhancement, not an authority.
2. Clerk linking is manual for existing accounts.
3. Legacy OTP and Clerk flows coexist in one security configuration and must remain carefully separated.
4. Coding exam problem visibility is dynamic rather than snapshotted when an assessment is published.
5. Piston runner has only process-level concurrency and no queue/distributed capacity policy.
6. Piston package/runtime availability is deployment-dependent.
7. Main Compose does not include Piston.
8. The Judge0 profile is separate and inactive for current APIs.
9. Migration order may require Flyway out-of-order for old databases that applied independent branch migrations.
10. The working tree is large and mixed; committing before review could combine unrelated changes.
11. There is no explicit production deployment workflow, TLS setup or secrets manager.
12. No refresh token/revocation system exists.
13. The ML service is only a health endpoint.
14. `package-lock` npm audit for realtime reported 5 high-severity dependency findings.

## Git status

The repository has many modified and untracked files. Do not assume every working-tree change is a coherent commit. Review uncommitted changes before creating a commit.
