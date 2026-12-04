# Task 2: question visibility — live verification

Implementation check results: three backend unit tests and seven targeted frontend tests passed; TypeScript and ESLint passed. The PostgreSQL integration test compiled but could not start because the execution environment denied the database socket connection. Docker access was also denied. The frontend production build stopped in the existing prebuild script because local `monaco-editor/min/vs` was missing. Live migration and real-runner checks below remain to be performed on the host.

## Start the updated application

For the Docker setup, open PowerShell:

```powershell
Set-Location 'D:\Final year project\prepPilot'
docker compose up -d --build core-service frontend
docker compose up -d gateway
docker compose logs --tail 80 core-service
```

Flyway should apply V11 successfully. Existing questions receive `BOTH`; their IDs, tests, submissions and exam allocations remain intact. Open your usual application URL (default gateway: http://localhost:8088) and hard-refresh. If you run Spring Boot from your IDE instead, restart that process with the usual environment settings and restart the Vite dev server. Do not start a second backend on the same port.

For a local frontend with missing Monaco files, run `npm ci` inside `frontend` before `npm run dev` or `npm run build`. The existing prebuild/predev script copies Monaco's assets.

Code execution requires the existing Piston service and installed runtimes. If necessary, start it with `docker compose -f infra/piston/compose.yaml up -d` from the repository root. Do not use the old Judge0 profile for this check.

## Change 1: visibility selector and backward compatibility

1. Sign in as admin; open `/admin/coding-problems`.
2. Open an existing question. **Question visibility** should show **Both** after migration.
3. Create a temporary question titled `Visibility check`, with statement `Read one line and print it unchanged`, any coding topic, EASY, and Active checked.
4. Set **Assessment only**. Add one visible test (`hello` -> `hello`) and one hidden test (`world` -> `world`). Save.
5. Reopen the question. The saved choice must still be Assessment only. Record its UUID from the edit URL.
6. The admin bank should show its visibility beside its difficulty/status.

The API accepts `visibility: PRACTICE | ASSESSMENT_ONLY | BOTH`. Invalid enum values return 400. Omitting visibility when creating a question defaults to BOTH; omitting it during an update preserves the saved value, so older clients cannot unintentionally expose a reserved question.

## Change 2: block every practice entry point

Sign in as a student in a separate browser/profile. Refresh `/student/practice`: `Visibility check` must be absent, including when filtering by its topic/difficulty. Opening `/student/practice/<problemId>` directly must show an unavailable/not-found error rather than the statement/editor.

In Postman, use your student Bearer token and your backend base URL (direct backend defaults to http://localhost:8080). These requests must return **404** for the reserved problem:

| Method | Path | Body |
|---|---|---|
| GET | `/api/coding-problems/<problemId>` | None |
| GET | `/api/submissions?problemId=<problemId>` | None |
| POST | `/api/coding/run` | JSON below |
| POST | `/api/coding/submit` | JSON below |

```json
{
  "problemId": "REPLACE_WITH_PROBLEM_UUID",
  "sourceCode": "print(input())",
  "language": "PYTHON"
}
```

This verifies server-side authorization even when someone bypasses the practice UI. Repeat after leaving an editor tab open and changing a BOTH question to Assessment only: subsequent practice Run/Submit requests must fail, although previously loaded text cannot be removed from browser memory.

## Change 3: allow the same question through an authorized exam

1. As admin, visit `/admin/coding-exams` (Assign coding marks).
2. Choose an existing shared exam that has no attempts yet; choose `Visibility check`, allocate 12 marks, and save. If no exam is available, prepare an exam through the existing exam workflow first; this task does not add exam creation.
3. As student, start that exam using the existing aptitude/exam flow. Open its Coding section and this question.
4. The statement and visible sample should load. In the browser Network tab, its detail request must be `/api/attempts/<attemptId>/coding/<problemId>`, not the practice-detail endpoint. Hidden test input/output must be absent from the response.
5. Run `print(input())`: expect **1/1**. Submit it: expect **2/2**, **12/12 marks**. Submit `print('hello')`: expect **1/2**, **6/12** for that submission; the exam retains the previous best **12/12**.
6. Copy the detail/Run/Submit requests into Postman. Another student's token must be rejected (4xx). A problem not allocated to that attempt must also be rejected. After final exam submission or expiry, detail/Run/Submit must be rejected for the original student too.

## Change 4: practice-only and both

Use a separate temporary question or a fresh exam for these checks; do not modify a question in an ongoing real assessment.

| Selection | Student practice list/detail/Run/Submit | New exam allocation and authorized exam use |
|---|---|---|
| Practice | Allowed while active | Rejected; excluded from the allocation selector |
| Assessment only | Rejected | Allowed while active, allocated, owned and in progress |
| Both | Allowed while active | Allowed under the same attempt checks |
| Active unchecked | Rejected | New allocation and detail/Run/Submit rejected |

Change the temporary question to Practice, save and reopen it; verify practice Run/Submit works and the allocation selector excludes it. Change it to Both and verify both flows. Rebuild/restart once more and verify saved choices persist.

Published snapshots are a later task. For now, changing visibility or archiving an already allocated bank problem changes its availability in existing rounds. Avoid editing questions during an active assessment until task 7 implements frozen versions.

## Automated checks

```powershell
Set-Location 'D:\Final year project\prepPilot\frontend'
npm test -- src/pages/CodingBank.test.tsx src/pages/PracticePage.test.tsx src/pages/MixedAttempt.test.tsx
npm run build
npm run lint
Set-Location '..\core-service'
.\mvnw.cmd "-Dtest=CodingPracticeServiceTest,CodingBankIntegrationTest,CodingExamMarksTest,CodingVisibilityIntegrationTest" test
```

Backend integration tests require the dedicated `preppilot_test` PostgreSQL database and DB_USER/DB_PASSWORD in the test process environment. Never point TEST_DB_URL at the application database. The visibility integration test uses a mocked runner and rolled-back data; the live checks above exercise real Piston execution.
