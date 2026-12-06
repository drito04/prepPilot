# Unified develop integration

Source heads reviewed on 2026-12-06:

| Branch | Commit | Contribution |
|---|---|---|
| develop | 82a89f78f730194a31f302cca9191aed444a0234 | Coding, aptitude, student campus profiles, staff assessments, section timers |
| feature/resume-analysis | 07d402bff65f41c09946ec90ee6e75d0b6aa8abe | Saved resume forms, preview, PDF export, resume API |
| integration/resume-develop | c49d3c7ba0b3f75456317d4a82182850658ee0a9 | Resume feature merged with older develop, editor fixes |

The resume feature branch is fully contained in integration/resume-develop. It does not require a separate merge.

## Integration decisions

- Preserve current develop campus-profile, preferences, staff assessment and timed-attempt routes.
- Link coding practice, aptitude practice, assessments, profile and resume from the student dashboard.
- Add resume navigation and the existing saved-resume status card.
- Link assessment management from both staff dashboards; expose admin coding tools in navigation.
- Connect profile upload to the resume builder with instructions to download and upload the PDF. These remain separate storage flows; saving builder data does not satisfy the profile PDF requirement automatically.
- Preserve develop's newer CodingExamMarksTest phase and eligibility assertions over the integration branch's older test rewrite.
- Move the new resume migration to V16; develop already uses V12 through V15.
- Preserve the integration branch's PDF dependency, editor implementation and configurable development API proxy.

## Validation

- Frontend: 19 test files, 92 tests passed, including student and staff dashboard regression checks.
- ESLint passed.
- Backend application and test sources compiled successfully.
- StudentViewsTest: 7 tests passed.
- Full frontend build remains blocked because @react-pdf/renderer was not available locally and dependency installation could not complete.
- Full backend tests are not verified: Docker/PostgreSQL was unavailable; the Mockito-based unit-test attempt also stalled in this environment.
- No unresolved conflict markers; git diff --check passed.

## Publishing status

Remote develop was NOT modified. Git fetch failed locally (DNS/network failure), and the connected GitHub API rejected creating the integration tree with HTTP 403, Resource not accessible by integration.

The local integration/dashboard-unified branch is a validated working snapshot based on the old local develop plus exact source files retrieved from GitHub. Its two local commits are preparation commits, not the original remote branch history. Do not push this snapshot directly over develop.

After GitHub network/write access is restored, use the completion script. It fetches and verifies all three reviewed source heads, requires clean checkouts, installs frontend dependencies, runs lint/tests/build and all backend tests, then creates a real merge commit with the current remote develop and integration/resume-develop as parents. A normal, non-forced push protects against concurrent remote updates.

Set DB_USER, DB_PASSWORD and TEST_DB_URL for a dedicated PostgreSQL test database before running; never use the production database. Then run from PowerShell:

```powershell
& 'D:\Final year project\prepPilot-integration\scripts\complete-develop-integration.ps1' -RepositoryPath 'D:\Final year project\prepPilot'
```

If any source branch changed, the script stops for another integration review. It also stops on any failed check.

## Existing branch databases

V16 is appropriate for a database tracking develop through V15, or a fresh database. If a teammate already applied the resume branch's old V6 or V12 resume migration, do not delete data or blindly run Flyway repair: that history conflicts with develop's differently named migrations. Back up that database and reconcile its migration history separately before using it with develop.
