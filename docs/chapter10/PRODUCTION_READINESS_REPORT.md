# VIJAYAAP v10.0.0 — Production Readiness Report

- **Release Status:** **`v10.0.0 — RELEASE CANDIDATE`** (NOT yet `PRODUCTION READY` or `VERIFIED STAGING RELEASE`)
- **Primary Remaining Blockers:** Windows Git checkout sync, Render Docker redeployment (current live URL serves an older pre-Ch10 build), live Firebase/Gemini owner checks, 5-viewport browser QA, and official government dataset ingestion.

---

## 1. Environment & Configuration Audit (`.env.example`)

All 16 lines of `.env.example` contain clean placeholders with zero secrets:

| Variable | Value in `.env.example` | Production Requirement |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | `"MY_GEMINI_API_KEY"` | Required server-side secret for live Gemini calls (omit only if intentionally running deterministic `offline_hybrid_rag` fallback) |
| `APP_URL` | `"MY_APP_URL"` | Required explicit HTTPS origin (e.g., `https://vijayaap.onrender.com`) — used in production CORS allowlist |
| `CORS_ALLOWED_ORIGINS` | *(empty)* | Optional comma-separated HTTPS origins allowed in production |
| `AI_TIMEOUT_MS` | `45000` | Server-side timeout (ms) for Gemini synthesis calls |

---

## 2. Container & Runtime Readiness (`Dockerfile`)

- **Base Image:** Multi-stage `node:22-alpine` (`builder` + `runner`).
- **Non-Root Execution:** Drops privileges via `USER node` after `chown -R node:node /app`.
- **Startup Command:** `CMD ["npx", "tsx", "server.ts"]`
- **Health Probe:** `HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3` against `http://127.0.0.1:3000/api/v1/ready`.
- **Critical Node 22 Startup Defect Note:** Running `node server.ts` directly on Node `v22.24.0` fails with `ERR_MODULE_NOT_FOUND` due to extensionless imports in `src/ml/index.ts`. **Staging and production deployments MUST use the Docker image (`CMD ["npx", "tsx", "server.ts"]`) and must NOT override the start command with `node server.ts`.**

---

## 3. Security, CORS & Dependency Posture

| Control | Status | Verified Result |
| :--- | :---: | :--- |
| Production CORS allowlist | `PASS` | `parseSafeOrigin()` / `buildAllowedOrigins()` enforces HTTPS-only explicit origins in production; rejects `localhost`, `127.0.0.1`, `[::1]`, `http:`, and `*` |
| Security headers & rate limiting | `PASS` | Helmet headers, `generalApiLimiter` (120/15m), `mlRouteLimiter` on GIS & 11 simulation routes, `aiRouteLimiter` (15/15m), `exportAndJobLimiter` (30/15m) |
| Request body limits | `PASS` | `64kb` default JSON limit (`80 KB` → `413`); `3mb` limit restricted to `POST /api/v1/gis/ingest` and `POST /api/v1/data-quality/ingest` (`120 KB` → `400` schema check) |
| SSE subscriber cap | `PASS` | `MAX_SSE_SUBSCRIBERS = 50`; subscriber `#51` rejected (`429`) |
| Unknown `/api/*` fallback | `PASS` | Explicit JSON `404` handler prevents HTML SPA fallback on missing API endpoints |
| Dependency vulnerability scan (`bun audit`) | `PASS` | **`0` vulnerabilities** across `607` packages (`199.00 ms`) |
| Compiled bundle secret scan (`dist/`, `ch7/dist/`, `ch9/dist/`) | `PASS` | `0` server API keys, private keys, GitHub tokens, service accounts, or `@google/genai` SDK code; only the public Firebase web client config (`AIzaSyCELQ...`) appears in `dist/` and `ch9/dist/` |
| Firestore rules validation | `PASS` | `npx eslint firestore.rules` exited `0` (0 errors / 0 warnings) |

*Note on minor runtime warning:* Opening 50 concurrent SSE streams emits `MaxListenersExceededWarning: 11 event listeners added to [AsyncJobManager]`. Non-blocking, noted for post-release cleanup.

---

## 4. Build, Test & Live Staging Comparison

| Check | Result | Notes |
| :--- | :---: | :--- |
| TypeScript (`bun run lint`) | `PASS` | Exit `0` across `140` `src/` files + `54` test suites |
| Automated tests (`rm -rf ch7/dist && bun run test`) | `PASS` | **`54 / 54` files, `280 / 280` tests passed, `0` failed, `0` skipped** (`64.60 s`) |
| Root build (`dist/`) | `PASS` | `2.89 s`, `3,321.2 KB` across `42` files |
| Chapter 7 build (`ch7/dist/`) | `PASS` | `1.12 s`, `1,756.0 KB` across `7` files |
| Chapter 9 build (`ch9/dist/`) | `PASS` | `1.78 s`, `3,795.3 KB` across `38` files |
| Local prod boot + shutdown | `PASS` | Boot `4,209.6 ms`, `22 / 22` HTTP probes passed, `SIGTERM` exited `code: 0` in `67.6 ms` |
| Live Render (`https://vijayaap.onrender.com`) | `OUTDATED` | Confirmed earlier to run a pre-Ch10 revision (missing `health.product`, allows `Origin: http://localhost:3000`, returns HTML fallback on `/api/v1/ready` & unknown `/api/*`, `POST /api/v1/water/irrigation` returns HTML `404`, Power BI returns `ap-economic-intelligence-powerbi.m`) |

---

## 5. Firebase & Data Quality Status

- **Firebase Project:** `protean-cairn-24flp`
- **Named Firestore Database:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`
- **Rules Parity:** Pending live owner verification against the deployed database.
- **Root Data Quality Scorecard:** **`60.6 / 100`** (`isOfficialCertification: false`, labeled **`ILLUSTRATIVE`** with 6 verified rule findings). Official government datasets are still required before claiming certified production data.
- **Chapters 6–9 Preservation:** `ch6/`–`ch9/` remain co-located and independently buildable/testable; RC 9.0.0 is **not** promoted into the root application.
