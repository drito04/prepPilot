# Run and check PrepPilot (Windows)

## 1. Configure

Install Docker Desktop and start its **Linux containers** engine. In PowerShell, open the extracted project folder:

```powershell
cd "path\to\prepPilot-latest"
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env`: set `DB_PASSWORD` and a random `JWT_SECRET` of at least 32 characters. For local password login, leave the Clerk values blank. To create staff accounts on a fresh setup, set `SEED_ADMIN_PASSWORD` and/or `SEED_INTERVIEWER_PASSWORD` before starting. **Exclude `.env` from the ZIP**; each teammate should create their own copy from `.env.example`.

For camera and audio, also set your **LiveKit Cloud** `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`. Use `APP_PUBLIC_URL=http://localhost:8088` when testing on this computer. A second computer needs an HTTPS application URL for browser camera access.

## 2. Start

```powershell
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

All main containers should show **running**; services with health checks should show **healthy**. Open [PrepPilot](http://localhost:8088/login). Verification and invitation emails go to [Mailpit](http://localhost:8025) with the default local mail settings.

Piston starts with the application. Its setup container installs and checks Python, Java, and C++ on the first run; downloading the runtimes can take several minutes. To repeat the language check:

```powershell
.\infra\piston\check-languages.ps1
```

## 3. Quick checks

- [Gateway health](http://localhost:8088/gateway-health) should show `ok`.
- [Core health](http://localhost:8080/actuator/health) and [realtime health](http://localhost:4000/health) should return healthy responses.
- Sign in as a staff user, create and start an interview, invite a student, then admit them. In the room, select **Join voice & video** and allow browser camera/microphone access. The media status should become **connected**.

If a service fails, inspect its logs:

```powershell
docker compose logs --tail=100 core-service realtime-service frontend gateway
```

To stop while keeping database data: `docker compose down`.
