# Development Roadmap

**Roadmap date:** 2026-12-06

## Priority legend

- **P0:** Safety, correctness or release blocker
- **P1:** Core product capability
- **P2:** Quality and expansion
- **P3:** Future product features

## P0 — Stabilize before release

1. Review and commit all current working-tree changes in separate coherent commits.
2. Add or complete a real Clerk end-to-end test using a non-production instance.
3. Document and test Clerk staff provisioning and account linking.
4. Resolve realtime npm audit findings or document accepted risks.
5. Establish Piston startup and runtime installation as one documented/automated setup step.
6. Decide whether Judge0 remains supported or remove dead/placeholder configuration.
7. Add database backup/restore and credential migration procedures.
8. Add smoke tests for:
   - gateway routing
   - Piston execution
   - Clerk/legacy auth switching
   - assignment/exam start/finalize
9. Clean or isolate test-artifact directories and confirm `.gitignore` coverage.
10. Record a release checklist and confirm no `.env` secrets are tracked.

## P1 — Complete core product workflows

1. Implement live interview scheduling and session management.
2. Implement group discussion rooms and moderation.
3. Add refresh/revoke/session management for legacy auth.
4. Add assessment publication snapshots so bank visibility/statement changes do not alter active exams.
5. Add rich exam result breakdown including aptitude/coding sections.
6. Add staff assessment list/detail/edit or archive behavior.
7. Implement peer solutions with approval/moderation.
8. Expand coding bank to a maintained subset of the 250-task plan.
9. Add server-side test-case validation/import tooling.
10. Add Piston queue controls, runtime availability checks and per-user execution limits.

## P2 — Engineering quality

1. Standardize API DTO and error naming across modules.
2. Add OpenAPI annotations to all endpoints and publish a versioned API spec.
3. Add integration tests for Clerk, campus uploads and combined finalization.
4. Add E2E browser tests for login, profile, aptitude, coding and staff assignment.
5. Add frontend route and component coverage for the current dashboard/landing suite.
6. Add Redis integration for meaningful realtime features or remove optional Redis if no feature depends on it.
7. Add structured logging and request correlation IDs.
8. Add metrics and alerting for core, Nginx, Piston and database.
9. Add database migration checks to CI.
10. Add Docker image/build cache optimization and vulnerability scanning.

## P3 — ML and advanced features

1. Define an explicit readiness-score feature schema.
2. Replace the ML health endpoint with a versioned inference contract.
3. Collect consented/authorized student training data.
4. Implement model training, validation and drift monitoring.
5. Add explainable readiness factors to student/staff views.
6. Integrate ML with core asynchronously and add fallback behavior.
7. Add recommendations based on weak topics and coding submissions.
8. Build notification and progress-event architecture.

## Short-term implementation sequence

```mermaid
gantt
    title Suggested Next 6 Sprints
    dateFormat  YYYY-MM-DD
    section Stabilization
    Review working tree           :a1, 2026-12-07, 2d
    P0 security and Piston checks :a2, after a1, 5d
    section Core product
    Assessment snapshots          :a3, after a2, 5d
    Staff management UX           :a4, after a3, 5d
    Peer solutions                :a5, after a4, 7d
    section Quality
    E2E tests                     :a6, after a5, 7d
    Production deployment docs    :a7, after a6, 5d
    section Future
    Live/realtime roadmap         :a8, after a7, 10d
    ML contract and model         :a9, after a8, 15d
```
