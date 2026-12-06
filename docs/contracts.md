# PrepPilot API contracts

This reference covers the APIs implemented on `develop`. Use the module references for assessment and coding workflows, and the running core service's [OpenAPI JSON](http://localhost:8080/v3/api-docs) for request and response schemas.

## Service routes and health checks

The Docker gateway runs at `http://localhost:8088` by default. Frontend requests use the same origin. The gateway forwards `/api/*` to Spring Boot and `/socket.io/*` to the realtime service, retaining the path in both cases.

| URL | Purpose |
| --- | --- |
| `http://localhost:8088/gateway-health` | Nginx liveness. Returns plain text `ok`. |
| `http://localhost:8080/actuator/health` | Core health check used by Docker Compose. |
| `http://localhost:8080/swagger-ui.html` | Local core Swagger UI. Swagger and Actuator are blocked at the gateway. |
| `http://localhost:4000/health` | Local realtime health and Redis status. Redis failure produces HTTP 503. |
| `http://localhost:8000/health` | Local ML service health, returning `{"status":"UP","service":"ml-service"}`. |

The core controller also exposes authenticated `GET /health` on port 8080. There is no `GET /api/health` controller. Use the Actuator URL above to check core health.

## Authentication

The core service issues HS256 JWTs. Core and realtime verify them with the same raw UTF-8 `JWT_SECRET` of at least 32 bytes. The claims are `sub` (user UUID), `role` (`STUDENT`, `INTERVIEWER`, or `ADMIN`), and `iat` and `exp` (Unix seconds). The lifetime defaults to 7,200 seconds and is set by `JWT_EXPIRY_SECONDS`. When the token expires, the user signs in again.

For protected REST routes, send `Authorization: Bearer <accessToken>`.

| Method and path | Access | Body | Success |
| --- | --- | --- | --- |
| `POST /api/auth/register` | Public | `fullName`, `email`, `password` | 201 with a message. Creates a student pending email verification and sends an OTP. |
| `POST /api/auth/verify-email` | Public | `email`, `otp` | 200 with a token and user. |
| `POST /api/auth/resend-verification` | Public | `email` | 200 with a message. |
| `POST /api/auth/login` | Public | `email`, `password` | 200 with a token and user. |
| `POST /api/auth/forgot-password` | Public | `email` | 200 with the same message for known and unknown addresses. |
| `POST /api/auth/reset-password` | Public | `email`, `otp`, `newPassword` | 200 with a message. |
| `GET /api/me` | Signed in | — | 200 with the current user. |
| `POST /api/admin/users` | Admin | `fullName`, `email`, `password`, `role` | 201 with the created, verified user. |

Login and email verification return `accessToken`, `tokenType` (`Bearer`), `expiresIn` (seconds), and `user`. User fields are `id`, `email`, `fullName`, `role`, and `createdAt`. Message responses contain `message`. OTPs are six-digit strings. Login returns 401 for bad credentials and 403 when valid credentials belong to an account that still needs email verification.

## Request and response conventions

- JSON fields use camelCase. Resource IDs are UUID strings and timestamps use ISO 8601. JWT time claims are numeric.
- Successful responses return the resource directly. List routes documented here return arrays, with endpoint-specific filters or limits where available.
- The core error envelope has `timestamp`, `status`, `error`, `message`, and `path`. Body validation can add `details`, an array of field errors. Nginx uses a smaller JSON envelope with `status`, `error`, and `message` for gateway failures.

```json
{
  "timestamp": "2026-12-06T10:30:00Z",
  "status": 400,
  "error": "BAD_REQUEST",
  "message": "Validation failed",
  "path": "/api/auth/register",
  "details": [{ "field": "email", "message": "must be a valid email" }]
}
```

## Profiles, assessments, and coding

| Area | Contract |
| --- | --- |
| Student profiles, uploads, staff eligibility and assessment publishing | [Campus profiles and staff assessment API](assessments-api.md) |
| Practice quiz and timed assessment attempts | [Aptitude and attempt API](aptitude-api.md) |
| Problem bank, practice submissions and exam coding | [Coding API](api-coding.md) |

Core owns the application PostgreSQL database and calls Piston for code execution. The Docker core service uses `PISTON_URL`, which defaults to `http://host.docker.internal:2000`. Realtime uses Redis for its health check and verifies tokens locally.

## Realtime

Connect to Socket.IO with `io(baseUrl, { auth: { token: accessToken } })`. The realtime service also accepts an authorization header during the handshake. It rejects missing or invalid tokens and disconnects when the token expires.

The implemented application event is `whoami`. Emit it with an acknowledgement callback to receive `{ userId, role }`. Direct HTTP diagnostics on port 4000 include authenticated `GET /whoami` and admin-only `GET /admin-ping`. The gateway routes Socket.IO traffic only for this service.

## Planned integrations

The readiness-score prediction API, realtime-to-core internal API, and Socket.IO rooms, signaling, chat and notifications are future work. The current ML service exposes only its health route.
