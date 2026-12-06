# System Architecture

**Documentation date:** 2026-12-06
**Git HEAD:** `82a89f7`

## 1. Architecture overview

```mermaid
flowchart LR
    Browser[React Browser]
    Gateway[Nginx Gateway\n:8088]
    Frontend[React/Nginx\n:5173]
    Core[Spring Boot Core\n:8080]
    Realtime[Node/Express/Socket.IO\n:4000]
    ML[FastAPI\n:8000]
    DB[(PostgreSQL\n:5432)]
    Redis[(Redis\n:6379)]
    Piston[Piston\n:2000]
    Mail[Mailpit\n:8025]

    Browser -->|/| Gateway
    Gateway --> Frontend
    Browser -->|/api| Gateway
    Gateway --> Core
    Browser -->|/socket.io| Gateway
    Gateway --> Realtime
    Core --> DB
    Core --> Piston
    Core --> Mail
    Realtime --> Redis
    Realtime -. Clerk role validation .-> Core
```

The browser uses the gateway origin for REST and Socket.IO traffic. Nginx retains `/api/*` and `/socket.io/*` paths and proxies static frontend routes to the frontend container. The ML service is not currently connected to core workflows and exposes only a health endpoint.

## 2. Technology stack

| Layer | Technology | Key source |
| --- | --- | --- |
| Frontend | React 19, React Router 7, TypeScript, Tailwind 4, Monaco assets, Vitest | `frontend/src/`, `frontend/package.json` |
| Core REST | Java 21, Spring Boot 4, Spring Security, JPA, JDBC, Flyway, JJWT, Spring Mail, springdoc | `core-service/` |
| Database | PostgreSQL 16 | `docker-compose.yml`, migrations |
| Realtime | Node 22, Express 5, Socket.IO 4, ioredis 6, Vitest | `realtime-service/` |
| Code execution | Piston API v2 | `infra/piston/`, `PistonRunner.java` |
| ML health | Python 3.11, FastAPI | `ml-service/app/main.py` |
| Gateway | Nginx Alpine | `infra/nginx/default.conf` |
| Email development | Mailpit | `docker-compose.yml` |
| Optional coding engine | Judge0 profile and PostgreSQL/Redis | `docker-compose.yml`, `infra/judge0/` |

## 3. Repository structure

| Path | Responsibility |
| --- | --- |
| `frontend/` | React app, authentication, routing, coding/aptitude/profile UI |
| `core-service/` | Main REST authority, database, auth, exams, profiles, grading |
| `realtime-service/` | Socket.IO/HTTP diagnostics, JWT validation, Redis health |
| `ml-service/` | Placeholder FastAPI health service |
| `infra/nginx/` | Gateway route and proxy configuration |
| `infra/piston/` | Piston compose and language setup scripts |
| `infra/postgres-init/` | Empty-volume database initialization |
| `infra/judge0/` | Optional Judge0 configuration and temporary assets |
| `docs/` | Architecture, contracts, schema and rollout guides |
| `.github/workflows/` | Frontend, core and realtime CI |

## 4. Frontend architecture

Entrypoints:

- `frontend/src/main.tsx` chooses Clerk or local password authentication.
- `frontend/src/App.tsx` defines all application routes.
- `frontend/src/components/Layout.tsx` supplies role navigation and workspace shell.
- `frontend/src/api/client.ts` adds bearer/JWT or Clerk tokens and maps HTTP errors.
- `frontend/src/auth/AuthProvider.tsx` implements legacy local sessions.
- `frontend/src/auth/ClerkAuthProvider.tsx` loads Clerk and maps Clerk sessions to `/api/me`.

### Routes

- Public: `/`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`
- Student: `/student`, `/student/profile`, `/student/profile/preferences`, `/student/practice`, `/student/aptitude`, `/student/attempts/:attemptId/coding`, coding problem routes
- Interviewer: `/interviewer`, `/interviewer/assessments`
- Admin: `/admin`, `/admin/assessments`, `/admin/coding-problems`, `/admin/coding-exams`

The layout uses route-role guards. Clerk adds a `/api/auth/session` endpoint, but normal REST identity comes through `/api/me` and bearer session tokens.

## 5. Core architecture

Main package areas:

- `config`: security, CORS, mail, seeding, OpenAPI
- `controller`: REST endpoints
- `dto`: transport objects
- `exception`: API error envelope and exception handling
- `model`: JPA entities
- `repository`: Spring Data repositories
- `security`: JWT/Clerk identities and access principal
- `service`: exam, auth, coding and Piston business logic

Core dependencies:

- PostgreSQL via JPA/JDBC
- Piston over HTTP
- SMTP/Mailpit
- Redis or realtime only through runtime-independent APIs; core does not directly use Redis
- Nginx as gateway

## 6. Authentication architecture

### Legacy/password mode

1. Frontend posts registration/login to `/api/auth/*`.
2. Core validates credentials and OTP state.
3. Core issues an HS256 JWT.
4. Frontend stores the token and expiry locally.
5. REST calls add `Authorization: Bearer`.
6. `JwtAuthFilter` creates `AuthPrincipal` with the database UUID and role.
7. Realtime verifies the same raw secret.

### Clerk mode

1. Frontend loads Clerk using `VITE_CLERK_PUBLISHABLE_KEY`.
2. Browser obtains a Clerk session token.
3. Core verifies Clerk JWTs and resolves an application user.
4. `ClerkAccounts` creates a student account or refreshes an existing linked account.
5. Password endpoints are denied and `/api/admin/users` is denied.
6. Realtime asks core/validates against the Clerk-aware flow as documented in `realtime-service/src/config.js` and auth code.

## 7. Aptitude workflow

```mermaid
sequenceDiagram
    participant S as Student
    participant F as Frontend
    participant C as Core
    participant DB as PostgreSQL
    S->>F: Open/start exam
    F->>C: POST /api/aptitude/exams/{id}/attempts
    C->>DB: Verify assigned/public exam and complete profile
    C->>DB: Insert or resume exam_attempt
    C->>F: Attempt, progress, questions, server time
    S->>F: SAVE/CLEAR/MARK action
    F->>C: PUT /questions/{id}
    C->>DB: Update attempt_answers
    S->>F: Submit aptitude
    F->>C: POST /submit
    C->>DB: Finalize or move attempt to CODING_READY
```

For combined assessments, submitting or expiring aptitude establishes the separate coding deadline. Coding submission and finalization share `exam_attempts` locking.

## 8. Coding workflow

```mermaid
sequenceDiagram
    participant S as Student
    participant F as Frontend
    participant C as Core
    participant P as Piston
    participant DB as PostgreSQL
    S->>F: Run/Submit
    F->>C: POST /api/coding/run or submit
    C->>DB: Load problem, visible/hidden cases
    C->>P: Execute source for each applicable case
    P->>C: compile/run verdict and output
    C->>C: Normalize output and calculate verdict
    alt Submit
        C->>DB: Insert code_submissions
    end
    C->>F: Verdict, passed/total, samples, runtime
```

Practice submissions have no attempt context. Exam submissions are checked against the attempt owner, problem allocation and coding deadline, then stored with maximum marks and generated awarded marks.

## 9. Staff assessment workflow

1. Staff loads `/api/staff/assessments/bank`.
2. Core verifies that all aptitude/coding IDs are valid.
3. Staff selects complete-profile students.
4. Core creates an exam, aptitude links, coding links and assignment rows transactionally.
5. Student list APIs expose only assigned/published exams.
6. Attempt, aptitude and coding services operate on shared rows.

## 10. Realtime architecture

- `/health` reports Redis status.
- `/whoami` requires a JWT and echoes the principal.
- `/admin-ping` requires `ADMIN`.
- `/socket.io/` is handled through Nginx and Socket.IO.
- `whoami` is an acknowledgement event.
- Connections receive an expiry timer and disconnect when JWT/Clerk session expires.

## 11. Docker topology

Main compose services:

- `postgres`, `redis`, `core-service`, `realtime-service`, `ml-service`, `frontend`, `mailpit`, `gateway`

The optional `coding` profile provides `judge0-server`, `judge0-worker`, `judge0-db`, `judge0-redis`, though active coding execution is currently implemented through Piston, not Judge0.

PostgreSQL is published on host port 5433 through `docker-compose.override.yml` and internally at 5432 through Compose.
