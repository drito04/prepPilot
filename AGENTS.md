# AI Agent Instructions

Documentation date: 2026-12-06

This file is the operating instruction for future AI coding agents working in PrepPilot.

## Read first

Before editing, read:

- [README.md](README.md)
- [docs/AI_AGENT_HANDOVER.md](docs/AI_AGENT_HANDOVER.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md)
- Relevant existing module documentation in [docs/](docs/)

## Repository state

- Git branch: `develop`
- Checked-in HEAD: `82a89f7`, commit `Merge pull request #7 from drito04/feature/fulltest`
- The working tree contains pre-existing uncommitted changes. Do not reset, restore or discard them.
- The coding-workspace resizable-layout change is in `frontend/src/pages/PracticePage.tsx` and `frontend/src/index.css`.
- Clerk integration is present in both frontend and core and is also represented by uncommitted files and migration V16.
- Migration V17 seeds the Two Sum coding problem.

## Mandatory rules

1. Preserve existing functionality and add tests for behavior changes.
2. Never edit a merged Flyway migration. Add a new numbered migration.
3. Keep `spring.jpa.hibernate.ddl-auto=validate`; database structure changes belong in Flyway.
4. Keep core and realtime authentication compatible. Core and realtime must receive the same `JWT_SECRET` in legacy mode.
5. Keep public REST routes explicit in `SecurityConfig`. Do not expose `/api/admin/**` outside ADMIN authorization.
6. Validate all frontend routes with `RequireAuth` and role-appropriate route groups.
7. Keep Clerk and legacy password modes mutually clear. In Clerk mode the password/OTP and password-based admin endpoints must remain disabled.
8. Preserve no-refresh-token behavior unless the project explicitly adds refresh support.
9. Use UUIDs for database resources and camelCase JSON field names.
10. Do not expose credentials, OTPs, password hashes, Clerk secret keys or JWT secrets in logs or documentation.
11. Do not change Piston protocol fields without updating `PistonRunner`, `CodingPracticeService`, frontend types and coding documentation.
12. Do not add a destructive database reset or migration rollback command to normal setup instructions.

## Source conventions

### Frontend

- React 19 function components and React Router 7.
- Tailwind 4 utility classes plus shared CSS variables/classes in `frontend/src/index.css`.
- API calls use `frontend/src/api/client.ts`.
- Authentication uses `AuthProvider` or `ClerkAuthProvider`; register providers in `frontend/src/main.tsx`.
- Role routing is centralized in `frontend/src/auth/roles.ts`.
- Keep Monaco fallback behavior functional: `SolutionEditor` uses local Monaco assets and falls back to a plain textarea.
- Coding drafts belong to the student and problem and are language-specific.
- Browser preferences may use `localStorage`, but server content must remain authoritative.
- Tests use Vitest and Testing Library.

### Core

- Java package: `com.prepPilot.core`.
- Controllers validate and authorize; services own business rules; repositories/JDBC own persistence.
- Use `@AuthenticationPrincipal AuthPrincipal` for the signed-in user.
- Use `@PreAuthorize` consistently at controller or method level.
- API errors should use the repository's `ApiException`/`GlobalExceptionHandler` conventions.
- Timed attempts and submissions require row locking or transactional checks where finalization or deadlines matter.
- Piston execution limits source size, test limits and concurrency.

### Realtime

- ES modules (`"type": "module"`).
- Express/Socket.IO authentication is in `realtime-service/src/auth/`.
- Redis is optional for tests but health is degraded if unavailable in deployed Compose.
- Socket connections must disconnect at token expiry.

## Database and migration conventions

- Migrations live in `core-service/src/main/resources/db/migration`.
- `hibernate.ddl-auto=validate` means migrations must exactly match entity mappings.
- Migration names use `V<number>__description.sql`.
- Existing database upgrade order must be considered when service branches or migrations have independent histories.
- The ER source is in `docs/DATABASE.md`; preserve `docs/database-inspection/preppilot-erd.svg` as the generated visual artifact.

## Change workflow

1. Read the relevant page/controller/service/repository migration/test.
2. Add or update a focused test before or together with the implementation.
3. For frontend changes: `npm run lint`, `npm test`, `npm run build`.
4. For realtime: `npm ci`, `npm test`.
5. For core: start PostgreSQL test DB, then `mvn test` or the Maven 21 container equivalent.
6. For Compose changes: `docker compose config`, `docker compose up -d --build --wait`, `docker compose ps`.
7. Report verification accurately. Distinguish not run, passed and failed.

## Critical files

- [frontend/src/App.tsx](frontend/src/App.tsx): route map
- [frontend/src/main.tsx](frontend/src/main.tsx): provider and Clerk selection
- [frontend/src/api/client.ts](frontend/src/api/client.ts): REST/auth behavior
- [frontend/src/pages/PracticePage.tsx](frontend/src/pages/PracticePage.tsx): coding workspace
- [core-service/src/main/java/com/prepPilot/core/config/SecurityConfig.java](core-service/src/main/java/com/prepPilot/core/config/SecurityConfig.java): authorization
- [AptitudeExamService.java](core-service/src/main/java/com/prepPilot/core/service/AptitudeExamService.java): timed aptitude lifecycle
- [CodingPracticeService.java](core-service/src/main/java/com/prepPilot/core/service/CodingPracticeService.java): Piston grading and submissions
- [PistonRunner.java](core-service/src/main/java/com/prepPilot/core/service/PistonRunner.java): code execution protocol
- [docker-compose.yml](docker-compose.yml): local system topology
- [infra/nginx/default.conf](infra/nginx/default.conf): gateway routing

## Do not falsely mark complete

Live interview rooms, group discussions, ML readiness scoring, peer solutions, publication snapshots and notification systems are not implemented merely because labels, planned files or landing-page copy mention them.
