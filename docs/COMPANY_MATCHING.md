# Company matching

Students open **Company matches** and click **Find my matches**. The service reads their latest saved Resume Builder data and completed assessment scores. Administrators manage roles at **Company jobs**; inactive roles are excluded. The catalog starts empty so sample companies are never represented as real vacancies. Add at least five distinct companies to receive five recommendations.

## Setup

Set a random `ML_SERVICE_TOKEN` in the repository's local `.env`. Compose passes the same secret to core and ML. Blank tokens disable inference. Never commit the secret. Start the stack using `docker compose up -d --build --wait`. Migration V25 creates the persistent job catalog without modifying existing migrations.

The first inference downloads `sentence-transformers/all-MiniLM-L6-v2`; outbound model-host access is required unless the model is already cached. The `ml-models` volume preserves downloads. Set `MATCHING_MODEL` on the ML service to a compatible SentenceTransformer model or local model directory if needed. Core uses a 120-second request timeout and returns a retryable 503 on model failure. Health is liveness only, not model readiness.

For local development, install `ml-service/requirements.txt`, export the same `ML_SERVICE_TOKEN` for core and ML, and run `uvicorn app.main:app --host 127.0.0.1 --port 8000` from `ml-service`. Core defaults to `http://localhost:8000`; override with `ML_SERVICE_URL`.

## Scoring and notebook provenance

The skill dictionary (402 canonical skills and aliases) was recovered from `resume analyzer/resume_analyzer_experiments.ipynb`. The notebook's exported `final_artifacts` were absent, so this integration does not claim to load its experimentally selected winner or a trained company predictor. MiniLM is one of the notebook's evaluated models.

Role alignment preserves the notebook's relative skill-to-semantic weights: `(0.40 × skill + 0.25 × semantic) / 0.65`. Skill coverage uses 70% required coverage and 30% overall coverage. When there are no required skills, overall coverage is used; when no skills are recognized, semantic similarity is used alone. Required/preferred headings guide extraction. Technical names such as Node.js and C++ retain punctuation. This parser remains heuristic; inspect the displayed skill gaps.

Long documents use overlapping chunks and averaged normalized embeddings, avoiding silent truncation to the first section. Job embeddings are cached in memory (up to 2048 descriptions); resume embeddings are not cached. The notebook's formatting/section/action-verb scores are omitted from company ranking because they are identical across companies for the same resume and the app supplies structured resume data.

Final alignment is 80% resume alignment plus 20% performance, where performance combines aptitude and coding percentages using the administrator's role-specific weights. These added weights are heuristics, not coefficients learned from hiring outcomes. Scores are not hiring probabilities. Missing metrics are excluded and remaining weights normalized; missing all applicable metrics means resume-only matching. A measured zero remains zero. No demographic, contact, or academic grade fields are used for ranking.

Performance uses each completed exam's normalized percentages, averaged across exams. Aptitude maxima come from question counts (one mark each); coding maxima come from allocated coding marks. Assigned assessment marks enter matching only after release. Released coding scores come from manual reviews; other coding scores use best submissions. Aptitude is recovered from the combined score, adding back integrity deductions before removing coding marks. Integrity penalties are not modeled as skill evidence. The current schema has no publication snapshots, so later edits to exam allocations can affect normalization.

Roles are ranked deterministically, then company names are normalized for case and whitespace and only the best role per company is retained. Fewer than five companies returns fewer results. The active catalog is limited to 5000 roles per inference request. Inference admits one request at a time; concurrent requests receive a retryable 503. Large catalogs may need offline embedding preparation or an asynchronous job queue beyond this initial integration.

## API and access

- `POST /api/me/company-matches`: STUDENT only; the authenticated principal supplies identity, and the server supplies resume and metrics.
- `GET/POST /api/admin/company-jobs`: ADMIN catalog list/create.
- `PUT/DELETE /api/admin/company-jobs/{id}`: ADMIN edit/delete.
- `POST /internal/company-matches`: internal FastAPI endpoint protected by `X-ML-Token`; not exposed through the gateway.

The inference response includes five or fewer matches, component scores, matched/missing skills, job descriptions, model identifier, resume version, and performance evidence. Results are recomputed on demand, not persisted. This version uses the saved Resume Builder, not the separate campus-profile PDF upload.

## Verification

Run `python -m unittest discover -s tests -v` from `ml-service`. Tests cover skills/aliases, unique companies, missing versus zero evidence, role weights, API authentication, validation and model failure. API tests mock embeddings; run a real-model smoke check separately when model dependencies are available.

Frontend checks: `npm run lint`, `npm test`, `npm run build`. Core checks: `mvn test` against a PostgreSQL test database; focused matching tests include catalog authorization, persistence and unreleased marks.

Verified locally on 2026-12-16: all 59 core tests passed against an isolated PostgreSQL 17 database; all 6 Python tests passed; frontend lint and production build passed; Compose configuration validated. A real cached MiniLM smoke test ranked a synthetic Python developer against a backend role (90.0) above an unrelated design role (26.36). This is a smoke test, not an accuracy benchmark. Docker startup could not be verified because the Docker Desktop Linux engine was stopped.

All 96 frontend tests (23 files) passed with `npm test -- --pool=threads --maxWorkers=1 --testTimeout=30000 --hookTimeout=30000`. Default fork workers timed out during startup on this machine. The 11 focused matching-page/navigation tests also passed with `--pool=vmThreads`.
