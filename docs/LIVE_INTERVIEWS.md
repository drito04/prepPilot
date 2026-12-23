# Live interviews and group discussions

## Merge note — 2026-12-17

This module was merged into `prepPilot-latest` alongside the existing assessment, resume, and company matching work. Its Flyway migrations are **V26–V28** in this folder because V19–V25 already belong to other features. The verification results below describe the peer's source folder; rerun the checks here before treating them as verification of this merged folder.

Implementation date: 2026-12-06. Deployment choice: **LiveKit Cloud**.

## Verification update — 2026-12-17

The technical interview room now uses a standalone light workspace, a light Monaco editor with textarea fallback, compact media, questions/chat/participants in the sidebar, distinct destructive controls, and a full-screen entry/loading transition that retains the same DOM element. Admitted candidates can use session chat. Language changes preserve source with a confirmation, and are rejected while execution is running. Both clients see the shared execution loading state; server and client guards reject overlapping runs. Saved source remains available read-only to admitted participants after session end.

Verified locally: frontend 104 tests, realtime 65 tests, frontend lint and production build, main Compose startup/health, all 55 core tests on a separate temporary PostgreSQL container, Flyway migrations through V21, isolated invitation/admission/chat workflow, authenticated LiveKit server connectivity, and real Piston Python/Java/C++ execution through authenticated interview APIs. Java and C++ compiler failures and Python runtime failures returned shared diagnostics. The API/socket smoke test also checks membership, waiting isolation, admission, question assignment, source/result recovery, chat, reconnect, editing revocation, duplicate execution, language safety, deadline and end blocking. These checks do not substitute for real two-browser media verification.

Browser: visually verified the candidate light entry/waiting room and full-screen preservation in Chrome. In the separately authenticated Brave admin session, verified session start/countdown, admission, coding enablement, editing permission grant, light Monaco loading and persisted candidate attention events. Question text was entered, but assignment was not confirmed. Browser code entry/shared output, chat, real two-way camera/audio, device/network recovery, screen sharing and recording remain unverified. After the user selected PrepPilot, the earlier active-tab approval block was resolved. Later the native helper returned a VS Code screenshot while bound to Brave, and automatic approval review rejected the next binding because it showed an `.env` file. Browser verification stopped at that point. Existing user sessions and data are preserved; disposable API smoke records are removed after each run.

Files changed for this update (the repository also contains earlier unrelated uncommitted work):

- Frontend: `src/pages/InterviewRoomPage.tsx`, `src/pages/interviews.css`, `src/components/SolutionEditor.tsx`, `src/api/interviews.ts`, plus `InterviewRoomPage.test.tsx` and `SolutionEditor.test.tsx`.
- Realtime: `src/interviews/service.js`, `store.js`, `transport.js`, `test/interviews.test.js`, `Dockerfile`, `.dockerignore`, and verification scripts under `scripts/`.
- Verification/setup: `infra/compose.interview-tests.yaml` and this document. No migrations, authentication modes, user credentials, commits or pushes were changed by this update.

Reproduce from the repository root (PowerShell):

```powershell
docker compose config --quiet
docker compose up -d --build --wait
docker compose -f infra/piston/compose.yaml up -d piston
.\infra\piston\check-languages.ps1
docker compose exec -T realtime-service node scripts/check-interview-flow.mjs
docker compose exec -T realtime-service node scripts/check-interview-media.mjs
docker compose -p preppilot-verify -f infra/compose.interview-tests.yaml up --abort-on-container-exit --exit-code-from core-tests
Push-Location realtime-service
npm.cmd ci
npm.cmd test
node --env-file=../.env scripts/check-interview-e2e.mjs
Pop-Location
Push-Location frontend
npm.cmd run lint
npm.cmd test -- --maxWorkers=2
npm.cmd run build
Pop-Location
```

The API/socket smoke command is for the local legacy-auth Compose setup, requires the root `.env` and host database port 5433, creates synthetic users, sends no email, and removes only its own records. Never print its tokens or environment values. `infra/compose.interview-tests.yaml` uses a separate tmpfs PostgreSQL instance and never targets the application database. Browser verification fixtures can be created/removed with `realtime-service/scripts/browser-interview-fixture.mjs`; they send no invitations and must be removed after inspection. Application: http://localhost:8088.

## Local update — 2026-12-07

- Fixed the room snapshot query: chat ordering explicitly uses `c.created_at`.
- The local Compose override now selects email/password JWT authentication for core, frontend and realtime. Existing accounts and roles are retained. A former Clerk-only user must use Forgot password to set a password; reset/verification messages use the configured SMTP server.
- Staff can enter **Student email** while scheduling. Scheduling commits the session and an email invitation together. Invitations reserve capacity even before registration. After sign-in, only an enabled account with the matching verified email can claim the invitation. The student enters the waiting room; the host starts the round and admits them.
- V27 stores email invitations and delivery state. The worker retries failed delivery up to five times; moderators can see delivery status and resend. SMTP acceptance does not prove inbox delivery. Delivery is at least once: a crash after SMTP acceptance but before commit can cause a duplicate email.
- Set `APP_PUBLIC_URL` to the application URL students can reach. `localhost` links work only on the same computer. Separate-computer camera access requires HTTPS.
- Realtime uses `MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_SMTP_AUTH`, `MAIL_SMTP_STARTTLS`, and `MAIL_SMTP_SECURE`. Defaults use local Mailpit at http://localhost:8025 and do not send to external inboxes. Port 587 typically uses AUTH + STARTTLS; port 465 uses AUTH + SECURE.
- `realtime-service/scripts/check-interview-flow.mjs` tests the database flow in a temporary isolated schema and removes only that schema afterward. `--mailpit` additionally sends a synthetic invitation to the local capture inbox. Real user sessions are untouched.

## Earlier release status (superseded by the dated verification update above)

Implementation is present, but **this is not yet a production-verified release**. The workspace dependencies are installed and lockfiles are present. Frontend/realtime unit suites and the frontend build/lint pass, including route-guard and proctor idempotency tests. Docker Compose configuration parses, but Docker API access is denied and no local JDK/Maven is available, so the Flyway upgrade, core suite and service startup were not verified. LiveKit credentials, recording storage, real camera/microphone access and separate-browser testing have not been verified. Do not deploy until the checks below pass.

Existing README/handover documents describing interviews as absent predate this work. Their earlier test counts are not validation of this module.

## Architecture and ownership

- Core authenticates users in the existing legacy or Clerk mode, owns Flyway migrations, and executes code through the existing PistonRunner.
- The realtime service owns interview operations and accesses only interview tables plus app_users for membership/account validation. Migrations V26–V28 are applied by core before realtime starts.
- PostgreSQL persists schedules, participants, code CRDT snapshots, language, execution results, chat and moderation/consent audit records. A session row lock serializes permission changes, recording decisions and document updates across service replicas.
- Redis distributes invalidations through the Socket.IO adapter and backs request limits. Socket clients fetch authorized snapshots; room broadcasts never contain code, chat or media credentials. This prevents previously admitted sockets from receiving new private content after removal.
- LiveKit Cloud carries real media. The application does not relay camera frames or imitate video calls. The frontend uses LiveKit device controls, speaker-aware participant tiles, screen sharing, audio rendering and reconnection.
- Yjs with y-monaco merges concurrent editor operations. The existing SolutionEditor supplies Monaco and its textarea fallback through an optional onReady lifecycle hook. Practice/exam editor behavior remains independent of interview dependencies.
- Students enter a dedicated full-screen route without the dashboard shell. An explicit full-screen action gates socket joining; a session-scoped route marker restores the active route after refresh. Visibility, focus, full-screen, navigation and connection events are grouped into idempotent PostgreSQL incidents and sent to moderator sockets. Browser-measured duration is approximate and contextual, not an automatic cheating verdict.
- Interviewers can assign prompts, send participant-specific warnings and review proctor events after a session. The active student's screen hides application navigation, chat, roster and interviewer-only controls.
- Interview code execution is an ungraded scratchpad. It does not create exam attempts, change aptitude marks or expose private coding test cases.

## Install and configure

From the repository root, use clean lockfile installs and run the frontend/realtime checks:

```powershell
Push-Location frontend
npm ci
npm run lint
npm test -- --maxWorkers=2 --testTimeout=15000
npm run build
Pop-Location
Push-Location realtime-service
npm ci
npm test
Pop-Location
```

Both `npm ci` operations must succeed from the checked-in lockfiles. Do not change CI to hide a lockfile mismatch.

Add the following values to the existing, untracked root .env file. Do not overwrite its database, auth, SMTP or Piston configuration:

```dotenv
LIVEKIT_URL=wss://YOUR-PROJECT.livekit.cloud
LIVEKIT_API_KEY=YOUR_SERVER_API_KEY
LIVEKIT_API_SECRET=YOUR_SERVER_API_SECRET
RECORDING_S3_BUCKET=YOUR_PRIVATE_BUCKET
RECORDING_S3_REGION=YOUR_REGION
RECORDING_S3_ACCESS_KEY=YOUR_STORAGE_ACCESS_KEY
RECORDING_S3_SECRET=YOUR_STORAGE_SECRET
# Optional for a compatible non-AWS destination:
RECORDING_S3_ENDPOINT=
```

Create the project credentials in LiveKit Cloud. Egress needs permission to write to the configured private bucket. A bucket administrator controls retention and authorized retrieval; the UI does not publish public recording URLs. Recording is unavailable until storage credentials are configured. Camera and microphone start off and require an explicit participant action.

```powershell
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
docker compose -f infra/piston/compose.yaml up -d piston
.\infra\piston\check-languages.ps1
```

The realtime service waits for core to be healthy, ensuring V26 has run. Existing database contents are preserved. There is no reset/rollback step.

For local core tests, use JDK 21 and Maven with the existing TEST_DB_URL/DB_USER/DB_PASSWORD configuration targeting a dedicated test database, then run `mvn test` inside core-service. Never point tests at the application database.

## Phase 1: scheduling, admission and access

Routes are `/student/interviews`, `/interviewer/interviews`, `/admin/interviews`, with `/:id` appended for a room. The list pages use the existing workspace navigation and role-specific `RequireAuth` guards. Active room routes keep `RequireAuth` and the interview route guard, then render the dedicated full-screen interview surface outside the dashboard layout.

Live check:

1. In browser A, sign in as staff and choose Live interviews. Create a 1:1 round near the current time. Capacity is exactly two including the interviewer.
2. Invite a student's email. The queued invitation is delivered through configured SMTP; in local Compose, Mailpit captures it at http://localhost:8025. For a GD, invite additional participants or registered staff moderators.
3. In browser B, sign in as that student. Open the invitation. Verify the waiting room has no media token, source code, output or chat history.
4. Staff starts the session (at most 15 minutes early) and admits the waiting student. Both browsers should show a server-derived countdown. Staff moderator links open the interviewer workspace; participant links open the student workspace.
5. Use a third, uninvited account: list excludes the session and direct access returns 403. An unrelated ADMIN has no automatic room access.
6. Repeat with a GD round, at least three participants and an additional staff moderator. Check capacity enforcement and participant removal.

## Phase 2: real media

1. Both admitted users choose Join voice & video. For participants with publish permission, this asks the browser for camera/microphone access and publishes both tracks; use the call controls to mute or turn video off. Participants without publish permission can listen and subscribe without publishing tracks.
2. Check two-way audio, video, speaking indicators, microphone/camera toggles, device selector menus and screen sharing.
3. Disable a participant's publishing as moderator. They should remain able to listen, but cannot publish tracks. Restore permission and let them explicitly turn their devices back on.
4. Briefly interrupt a browser's network. LiveKit should reconnect; Socket.IO restores the session snapshot. Code editing is disabled during disconnection. Expired app authentication requires a renewed connection rather than silently retaining privileges.
5. Remove the participant. Media is removed/revoked through LiveKit Cloud and further application requests are forbidden. End the session and verify everyone disconnects and token issuance stops.

Use headphones when two clients are close together to avoid feedback. Browsers require a secure context for camera/microphone: localhost is suitable for same-computer testing; another computer must use a properly configured HTTPS application origin. Plain `http://LAN-IP` is not an adequate camera test. Configure Clerk authorized parties and existing origin settings for that exact HTTPS origin.

## Phase 3: collaborative coding and Piston

1. Staff enables the editor and grants the student editing permission. Type concurrently in both browsers, including edits to the same line. Content should converge without replacing another user's document wholesale.
2. Moderator changes Python/Java/C++; the language updates in both browsers. Java must declare Main, as in existing practice execution.
3. Enter `print(2 + 3)` in Python, then Run shared code. Both clients should see stdout 5 and execution metadata. Try a syntax error and an infinite loop to verify diagnostics/time limits.
4. Revoke editing and try changing/running code as the participant; the server must reject it. Disabling coding hides the editor for everyone and rejects direct update/run requests.
5. Refresh a browser and restart realtime-service. The accepted document, language, chat and result must survive. Reconnection restores the server document; rejected/unsent offline changes are discarded rather than replayed after permissions change.
6. Send chat messages, reconnect and check history. Waiting and removed users must never receive those messages. Test the original coding Run/Submit and aptitude workflows again.

Source/stdin is limited to 65,536 characters; updates are limited to 128 KiB; CRDT history is bounded at 2 MiB. At the history bound create a fresh session. Piston runs at 3 seconds/128 MiB with four concurrent interview executions per core process. One execution per room is leased for 45 seconds. Results identify their source snapshot, language, executor and time; they are not assessment marks.

## Phase 4: consent and recording

1. Withhold one admitted participant's consent. Start consented recording must return 409 and must not start Egress.
2. All admitted participants explicitly check consent. Start recording as moderator and verify a real Egress job in LiveKit Cloud and the recording indicator in each browser.
3. While recording, invitation and admission are blocked. Stop recording before changing the roster.
4. Withdraw consent or remove a participant. Egress must stop before the consent/removal change is committed. If LiveKit is unavailable, the operation returns an error rather than falsely reporting a successful stop.
5. End the session or let its deadline expire. Check Egress is stopped, media is closed, and the completed MP4 exists in the private bucket under `interviews/<session-id>/`.

The service reconciles media leases and deadlines every five seconds. Token expiry limits initial entry, not the lifetime of an established LiveKit connection; server reconciliation removes peers whose application lease expired. Cloud token revocation is required, so this configuration intentionally rejects self-hosted URLs.

## Phase 5: full-screen and proctoring

Use two separate browser profiles or browsers: one signed in as INTERVIEWER and one as STUDENT. For a two-computer check, publish the app behind HTTPS first. Keep the interviewer page visible during student actions.

1. Schedule/start a 1:1 session and admit the student. Confirm the student disclosure describes tab visibility, window focus, full-screen exits, navigation and connection interruptions. Confirm the dashboard sidebar and profile controls are absent.
2. The student must remain outside the room until pressing **Enter full screen and continue**. After that explicit action, the interviewer should see the student join.
3. Switch student tabs and windows, exit full screen, and try browser-back/internal navigation. Verify warnings appear and focus/visibility/full-screen signals overlap into one incident. The interviewer panel should update live and show the student, event, timestamp, duration and violation count.
4. Restore focus/full screen. Refresh the student page after accepting the browser warning: the active route should restore, require another full-screen action, rejoin the room, and retain assigned questions and shared code.
5. Interrupt and restore the student network. Verify one connection event and recovery. Repeat rapid tab/full-screen changes to ensure duplicate delivery does not increase incident count.
6. Have the interviewer assign a question, disable/re-enable coding, revoke/restore edit permission, send a warning, then end the session. Confirm question and event history remain in the moderator's ended-session report. Events are never labeled as cheating.
7. Use **Request to leave**, confirm the interviewer receives it, then use Emergency exit. Verify the event is recorded and the student is released from the route guard.

Browser monitoring is client-reported and cannot establish intent or prove misconduct. Event timestamps use server time; duration is an approximate client measurement.

## API reference

All endpoints below require an application Bearer token. Realtime revalidates the user through core `/api/me` in both auth modes. Room membership and current database permissions are checked independently of the role claim.

| Method | Endpoint | Request / result |
|---|---|---|
| GET | /realtime-api/interviews | Up to 100 member sessions |
| POST | /realtime-api/interviews | `{title, kind: INTERVIEW or GD, scheduledAt: ISO datetime, durationSeconds: 60..14400, capacity: 2..30}`; staff only; returns `{id}` |
| GET | /realtime-api/interviews/:id | Authorized snapshot, participants, serverTime, endsAt; admitted users also receive document, execution and latest 100 chat messages |
| POST | /realtime-api/interviews/:id/join | Moves INVITED to WAITING; returns snapshot |
| POST | /realtime-api/interviews/:id/commands | Command table below; returns `{ok:true}` |
| POST | /realtime-api/interviews/:id/media | Admitted/live only; returns `{token,url}`; media token TTL at most 120 seconds and bounded by application/session expiry |
| POST | /realtime-api/interviews/:id/run | `{stdin}`; server executes the persisted Yjs source/language and shares the result |
| POST | /api/interviews/:id/run | Core authorization + Piston boundary; `{language,sourceCode,stdin}`; result `{code,status,stdout,stderr,runtimeMs}` |

| Command action | Other fields | Authorization |
|---|---|---|
| start / end | none | Session moderator |
| coding | enabled:boolean | Moderator, live |
| language | language:PYTHON/JAVA/CPP | Moderator with live editing permission |
| invite | email, moderator:boolean | Moderator; staff accounts only for moderator invitations |
| question:add | prompt | Moderator; appends an interview question |
| warning | userId, message | Moderator; admitted participant only; private live delivery and persisted report event |
| admit / remove | userId | Moderator; owner cannot be removed |
| permission | userId, canEdit:boolean, canPublish:boolean | Moderator; target cannot be a moderator |
| consent | consent:boolean | Admitted participant, live |
| record-start / record-stop | none | Moderator; start also requires unanimous admitted consent |

Students may POST `/realtime-api/interviews/:id/proctor-events` with `{eventId,eventType,phase,signals,durationMs?}`. Event types are `ATTENTION_LOST`, `CONNECTION_INTERRUPTED`, `NAVIGATION_ATTEMPT`, and `LEAVE_REQUEST`; phases are begin/update/end/instant. Server authorization requires a live session and an admitted non-moderator participant. Event UUIDs are idempotent per session and student, overlapping attention signals share one incident, and durations are bounded to one hour. Interviewers receive `proctor:event`; the affected participant receives `proctor:warning`. `GET /:id` includes questions for admitted members and proctor history only for moderators, including after the session ends.

Socket.IO uses the existing `/socket.io` transport path and `/interviews` namespace. Handshake auth is `{token}`. Token expiry disconnects sockets. Client uses WebSocket transport, avoiding HTTP polling affinity requirements across replicas. Every request event requires an acknowledgement callback returning `{ok:true,data}` or `{ok:false,status,message}`.

| Event | Payload | Behavior |
|---|---|---|
| session:join | `{id}` | Enter waiting room, subscribe to invalidations, receive authorized snapshot |
| session:sync | `{id}` | Re-read current authorized snapshot |
| code:update | `{id,update: base64 Yjs binary update}` | Check admission/editor grant, merge under row lock, persist, invalidate room |
| chat:send | `{id,body}` | Admitted/live only, trimmed 1..2000 characters, persist and invalidate |
| session:changed | no payload | Server invalidation only; fetch an authorized snapshot |

Expected errors: 400 invalid input, 401 expired/missing auth, 403 membership/permission, 404 missing resource, 409 lifecycle/consent/capacity conflict, 413 oversized source/document, 429 rate/concurrency limit, 503 upstream/configuration outage. Secrets, media tokens and source are not written to audit logs. Audit includes moderation commands and consent decisions.

## Verification matrix and release gate

| Check | Current result |
|---|---|
| Realtime tests | 5 files, 63 passed |
| Frontend tests | 23 files, 98 passed with two workers and 15-second test timeout |
| Frontend TypeScript/production build | Passed; interview room is code-split |
| Frontend lint | Passed |
| Compose configuration | `docker compose config --quiet` passed |
| Core tests, Flyway upgrade, container startup | Not run: Docker config access denied and no local JDK/Maven |
| Real calls, recording, browser/computer matrix | Not run |
| Clean lockfile installs (`npm ci`) | Not run |
| Proctor event authorization/idempotency and route guard | Passed as part of the current suites |

Before release, run the complete automated suites and the following **real** matrix. Record observed results, browser versions, machine/network and date; do not mark a row passed from unit tests.

| Clients | Required checks |
|---|---|
| Chrome + Edge, same computer, separate accounts | Admission, media, concurrent edits, chat, mute/publish controls, removal |
| Chrome + Firefox | Media negotiation, device controls, screen share, reconnection |
| Chromium + Safari/WebKit where available | Permission prompts, playback, editor fallback, screen share support |
| Two computers over HTTPS, different networks | Two-way media/TURN, reconnect, shared code, deadline enforcement |
| Three or more clients in GD | Active speaker changes, moderator permissions, capacity and unanimous consent |
| Legacy deployment and Clerk deployment separately | Identity mapping, staff authorization, expiry, no cross-account access |

Additional production release checks: record-start/stop crash recovery, provider outages during consent withdrawal, recording completion/storage failures, room end during a running Piston request, disabled accounts, Redis/Postgres failures, and concurrent moderation across replicas. The current automated tests do not substitute for these failure-injection checks or a concurrency/load test.

## Vendor references

- [LiveKit grants and token lifecycle](https://docs.livekit.io/frontends/reference/tokens-grants/)
- [LiveKit room service](https://docs.livekit.io/reference/server-sdk-js/classes/RoomServiceClient.html)
- [LiveKit Egress](https://docs.livekit.io/reference/server-sdk-js/classes/EgressClient.html)
- [LiveKit media controls](https://docs.livekit.io/reference/components/react/component/controlbar/)
- [Yjs document update protocol](https://docs.yjs.dev/api/document-updates)
