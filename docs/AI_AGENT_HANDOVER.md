# AI Agent Technical Handover

**Handover date:** 2026-12-06
**Branch:** `develop`
**Checked-in HEAD:** `82a89f7`

## Immediate state

The repository is currently runnable as a Docker Compose application. The working tree contains substantial uncommitted changes. Do not treat all of them as a clean commit ready to ship.

Latest local implementation work:

- Coding problem/solution and editor/test-case areas can now be resized.
- Split positions persist in `localStorage`.
- Horizontal split is keyboard-accessible using left/right arrows.
- Vertical split is keyboard-accessible using up/down arrows.
- Frontend build and test suite pass.

Before committing, review all modified/untracked files with `git diff` and `git status`. Do not run a reset or restore.

## Recommended first commands

```powershell
cd "C:\Users\Rohit Halder\projects\final yP\prepPilot"
git --no-pager status --short --branch
git --no-pager log -10 --oneline

docker compose up -d --build --wait
docker compose ps

cd frontend
npm test
npm run build

cd ../realtime-service
npm test

cd ../core-service
# Use Docker Maven test container or a host Maven/JDK setup
```

## Critical architectural decisions

1. Spring core owns application identity, profiles, assessments and grading.
2. PostgreSQL is the durable source of truth.
3. Piston executes code through HTTP. Piston is not in the main Compose stack.
4. Nginx is the browser-facing gateway.
5. Realtime is an isolated Express/Socket.IO service using Redis.
6. Clerk and local password auth are alternate modes, not simultaneous account providers.
7. The frontend stores no server-owned verdict or assessment result locally.
8. The coding draft is the only current explicit browser-persisted coding state.
9. Timeouts and finalization are server-authoritative.
10. Every attempt is unique per exam/student.

## Preserve these behaviors

- Legacy JWT roles and `AuthPrincipal` are still authoritative in legacy mode.
- Clerk account creation always begins as `STUDENT`.
- A staff account must be provisioned/linked by trusted database operations.
- Complete campus profiles are required before published exams.
- Assigned-only exams reject unassigned students.
- Aptitude and coding share the same `exam_attempt` row.
- Coding submission locks the attempt before finalization.
- The highest coding submission marks determine the coding score.
- Practice submissions use no attempt and no marks.
- Hidden test cases are excluded from `Run` and remain present in `Submit`.
- Normalized output comparison trims line trailing whitespace and final trailing newlines.
- Piston source is limited to 64 KiB.
- Flyway, not JPA, changes schema.

## Editing map

### Authentication

- Frontend provider selection: `frontend/src/main.tsx`
- Legacy provider: `frontend/src/auth/AuthProvider.tsx`
- Clerk provider: `frontend/src/auth/ClerkAuthProvider.tsx`
- API bearer and error handling: `frontend/src/api/client.ts`
- Core security: `core-service/src/main/java/com/prepPilot/core/config/SecurityConfig.java`
- JWT parsing: `core-service/src/main/java/com/prepPilot/core/security/JwtService.java`
- Clerk parsing: `core-service/src/main/java/com/prepPilot/core/security/ClerkIdentity.java`
- Clerk account resolution: `core-service/src/main/java/com/prepPilot/core/security/ClerkAccounts.java`

### Aptitude

- Frontend attempt: `frontend/src/pages/AptitudeAttemptPage.tsx`
- Exam list: `frontend/src/pages/AptitudePage.tsx`
- Core controller: `AptitudeExamController.java`
- Core lifecycle: `AptitudeExamService.java`
- Attempt entities/repositories: `ExamAttempt`, `Exam`, `AttemptAnswer`

### Coding

- Coding bank: `frontend/src/pages/CodingBank.tsx`
- Workspace: `frontend/src/pages/PracticePage.tsx`
- Monaco fallback: `frontend/src/components/SolutionEditor.tsx`
- Core bank controller: `CodingProblemBankController.java`
- Core execution: `CodingPracticeService.java`
- Piston protocol: `PistonRunner.java`
- Exam allocation/execution: `CodingExamController.java`

### Staff assessments

- Frontend: `frontend/src/pages/StaffAssessmentsPage.tsx`
- Core: `StaffAssessmentController.java`
- Student assignment: `exam_student_assignments`

### Realtime

- App/health: `realtime-service/src/app.js`
- Socket: `realtime-service/src/socket.js`
- Auth: `realtime-service/src/auth/`
- Server startup: `realtime-service/src/server.js`

## Coding conventions

### Frontend

- Use the existing utility/CSS patterns.
- Keep route guards role-specific.
- Use `request()` for authenticated API calls.
- Keep 401 handling delegated to the auth provider.
- Preserve fallback plain-text editor behavior.
- Prefer existing components (`Button`, `PanelTabs`, `Alert`, `Loading`, `SolutionEditor`) before adding duplicates.
- Add tests under `frontend/src/**/*.test.tsx`.

### Java

- Controller classes map HTTP and call services/JDBC.
- Services own business validation and state transitions.
- JDBC is used for complex or aggregate SQL; JPA repositories cover entities.
- Use transactions for create/submit/finalize operations.
- Keep validation annotations at DTO/request-record boundaries.
- Use `ApiException` for expected domain/API failures.

### SQL

- Never modify an applied migration.
- Add a new migration for a schema change.
- Review Hibernate entities after migration changes.
- Keep unique and check constraints close to data invariants.
- Preserve PostgreSQL UUID and timestamptz behavior.

## Testing baseline

Current verified:

- Frontend 21 files, 86 tests passed.
- Realtime 3 files, 32 tests passed.
- Core 50 tests passed.
- Frontend production build passed.
- Core/realtime/frontend Docker containers reached healthy state.

Commands:

```powershell
cd frontend
npm run lint
npm test
npm run build

cd ../realtime-service
npm test

cd ../core-service
# Set TEST_DB_URL and DB credentials, then:
mvn test
```

CI runs frontend lint/test/build, realtime npm test, and core Maven test against PostgreSQL.

## What is not complete

- Live interview rooms
- Group discussions
- ML readiness inference
- Peer solutions
- A complete 250-problem bank
- Assessment snapshots
- Legacy refresh/revoke tokens
- Production deployment/TLS/secrets automation
- Judge0 as an active coding backend

## Common failure modes

### Docker core cannot connect to PostgreSQL

Check `DB_URL`, `DB_USER`, `DB_PASSWORD`, container status and PostgreSQL logs. Existing volumes preserve initial role credentials.

### 401 from frontend

Confirm whether Clerk or legacy auth is active. Do not send password/OTP requests in Clerk mode.

### Piston unavailable

Start Piston and install runtimes. Check `APP_PISTON_URL`/`PISTON_URL`; Compose core defaults to `host.docker.internal:2000`.

### Core migration failure

Use `docker compose logs core-service --tail 100`. Never edit applied migrations; add a new migration.

### Coding submission closed

Verify attempt status, ownership, allocation, `coding_expires_at` and active problem visibility.

### Frontend route forbidden

Verify JWT/Clerk role maps to `STUDENT`, `INTERVIEWER` or `ADMIN` and route guard expectations.

## Recommended next agent task

Start with P0 stabilization: review and separate uncommitted changes, verify a real Clerk instance, automate Piston readiness, and add end-to-end smoke coverage. Do not begin live interview or ML work until auth, assessments and Piston stability are demonstrably clean.
