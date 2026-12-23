# PrepPilot — Placement Preparation Tracker

PrepPilot is a placement-preparation platform for aptitude practice, timed assessments, coding practice and coding examinations. The repository is under active development on `develop`.

**Documentation date:** 2026-12-06
**Checked-in Git HEAD:** `82a89f7` (`develop`)
**Working tree:** intentionally dirty with Clerk, landing/dashboard, assessment, coding-bank and resizable-workspace changes

For the complete repository handover, use [AGENTS.md](AGENTS.md), [Architecture](docs/ARCHITECTURE.md), [Database](docs/DATABASE.md), [API documentation](docs/API_DOCUMENTATION.md), [Project status](docs/PROJECT_STATUS.md), [Roadmap](docs/DEVELOPMENT_ROADMAP.md), and [AI handover](docs/AI_AGENT_HANDOVER.md).

Company matching now connects saved resumes and assessment performance to company job descriptions. See [Company matching setup and scoring](docs/COMPANY_MATCHING.md) for configuration, usage, and limitations. The older health-only ML descriptions below predate this integration.

Live interview and group discussion rooms are integrated with scheduling, invitations, shared coding, and LiveKit media. See [Live interviews](docs/LIVE_INTERVIEWS.md) for setup and verification. This integration uses Flyway migrations V26–V28 to coexist with the assessment and company matching migrations.

## Team

| #   | Name   | Role                    | Owns                                   |
| --- | ------ | ----------------------- | -------------------------------------- |
| P1  | <name> | Frontend lead           | `frontend/`                            |
| P2  | <name> | Core backend A          | `core-service/` (auth, users, content) |
| P3  | <name> | Core backend B          | `core-service/` (exams, coding)        |
| P4  | <name> | Realtime lead           | `realtime-service/`                    |
| P5  | <name> | ML and integration lead | `ml-service/`, Docker, Nginx, CI       |

## Architecture

```
Browser -> Nginx gateway
           |-- /           -> React frontend
           |-- /api/       -> Spring Boot -> PostgreSQL, Piston
           |-- /socket.io/ -> Node.js     -> Redis

FastAPI exposes a separate local health endpoint.
```

## Repository structure

| Folder              | Description                                          |
| ------------------- | ---------------------------------------------------- |
| `frontend/`         | React web app                                        |
| `core-service/`     | Spring Boot auth, profiles, assessments, and coding  |
| `realtime-service/` | Node.js Socket.IO authentication and diagnostics     |
| `ml-service/`       | FastAPI health endpoint                              |
| `infra/nginx/`      | Gateway configuration                                |
| `infra/piston/`     | Code runner and language setup                       |
| `docs/`             | API contracts and feature guides                     |

## Tech stack

- **Frontend:** React, React Router, Tailwind CSS
- **Core:** Java, Spring Boot, Spring Security (JWT), PostgreSQL, Flyway
- **Realtime:** Node.js, Express, Socket.IO, Redis
- **ML service:** Python, FastAPI
- **Code execution:** Piston
- **DevOps:** Docker, Docker Compose, GitHub Actions

## Getting started

Install Docker Desktop and start its Linux engine. From the repository root:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env before first startup:
# DB_NAME, DB_USER, DB_PASSWORD, JWT_SECRET
# Optional: Clerk, seed users, SMTP, gateway port

docker compose up -d --build --wait
docker compose ps
```

`.env.example` contains safe placeholders only. Never commit a real `.env`. Existing PostgreSQL volumes retain old credentials; if credentials change, update the database role and `.env` together before recreating the core service.

```powershell
Open [PrepPilot](http://localhost:8088/login). Start Piston separately and install its runtimes for coding execution:

```powershell
docker compose -f infra/piston/compose.yaml up -d piston
.\infra\piston\check-languages.ps1
```

| URL | Purpose |
| --- | --- |
| [Gateway health](http://localhost:8088/gateway-health) | Nginx liveness |
| [Core health](http://localhost:8080/actuator/health) | Spring Boot health |
| [Core Swagger UI](http://localhost:8080/swagger-ui.html) | Local interactive REST reference |
| [Realtime health](http://localhost:4000/health) | Node.js and Redis health |
| [ML health](http://localhost:8000/health) | FastAPI health |
| [Mailpit](http://localhost:8025) | Local verification and password-reset emails |

Use `docker compose down` to stop the application and keep its data. PostgreSQL initializes its users and databases on an empty volume. If you change existing credentials, update the database role and `.env` together before recreating the core service.

## Branching and workflow

- `main`: always working, protected, changes only through pull requests.
- `develop`: integration branch.
- `feature/<module>-<name>`: one branch per piece of work, for example `feature/auth-login`.
- Every pull request needs one reviewer's approval.
- Commit messages are short and descriptive.

## Verification

The current suite results are:

| Area | Command | Result |
| --- | --- | --- |
| Frontend | `cd frontend && npm test` | 21 files, 86 tests passed |
| Realtime | `cd realtime-service && npm ci && npm test` | 3 files, 32 tests passed |
| Core | Maven test suite in Maven 21 container against PostgreSQL test DB | 50 tests passed |
| Frontend build | `cd frontend && npm run build` | Passed |
| Docker stack | `docker compose up -d --build --wait` | All main services healthy |

Health endpoints also returned 200 for gateway, core, realtime and ML during local verification. Piston must be treated separately because it is not part of the main Compose stack.

## Key documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [Complete API reference](docs/API_DOCUMENTATION.md)
- [Project status](docs/PROJECT_STATUS.md)
- [Development roadmap](docs/DEVELOPMENT_ROADMAP.md)
- [AI-agent handover](docs/AI_AGENT_HANDOVER.md)
