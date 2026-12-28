# VIJAYAAP v10.0.0 — Owner Validation Report

- **Release Status:** **`v10.0.0 — RELEASE CANDIDATE`**
- **Scope:** Separates checks executed and verified directly inside the recovered container from live owner-account checks that remain **`BLOCKED`** without interactive user credentials or live cloud secrets.

---

## 1. Summary Matrix

| Validation Area | Status | Evidence / Blocker |
| :--- | :---: | :--- |
| Offline Hybrid RAG (5 concurrent requests) | `PASS` | `5 / 5` returned HTTP `200` in `185.8 ms` |
| API access & role enforcement (RBAC) | `PASS` | Analyst rejected (`403`) on `data-quality/ingest`, `gis/ingest`, `gis/quality/assess`; unauthenticated rejected (`401`) on `gis/ingest` |
| Request body size limits | `PASS` | `80 KB` rejected (`413`) on standard `64kb` route; `120 KB` accepted by `3mb` ingestion parser and rejected (`400`) by schema validation |
| SSE connection limit | `PASS` | Opened `50` concurrent event streams; subscriber `#51` rejected (`429`) |
| Firestore rules static check & unit tests | `PASS` | `npx eslint firestore.rules` exited `0` (0 errors, 0 warnings); `4 / 4` rules tests passed in full suite |
| Live Firebase Google Sign-In | `BLOCKED` | Requires interactive browser sign-in with owner account (`chandrasekharuppu4438@gmail.com`) |
| Live Firestore RBAC & deployed rules parity | `BLOCKED` | Requires authenticated live sessions against project `protean-cairn-24flp` and named DB `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c` |
| Live 5-request Gemini soak test | `BLOCKED` | Requires a live server-side `GEMINI_API_KEY` and staging quota confirmation |

---

## 2. Verified Local Container Checks (Executed Against Live Server)

All checks below ran directly against the recovered `server.ts` implementation using `./node_modules/.bin/tsx`:

1. **Five-Request Concurrent Offline Hybrid RAG Fallback**
   - Result: `ok: true`, HTTP statuses `[200, 200, 200, 200, 200]`, total elapsed **`185.8 ms`**.
   - Confirms that when `GEMINI_API_KEY` is missing, authenticated `/api/v1/ai/chat/stream` requests return deterministic `offline_hybrid_rag` SSE responses with explicit data-limitations messaging and no fabricated AI claims.
2. **Role-Based Access & Unauthenticated Guards**
   - Analyst calling `POST /api/v1/data-quality/ingest` → **`403`**
   - Analyst calling `POST /api/v1/gis/ingest` → **`403`**
   - Analyst calling `POST /api/v1/gis/quality/assess` → **`403`**
   - Unauthenticated calling `POST /api/v1/gis/ingest` → **`401`**
   - Earlier live production-mode probe (`22 / 22` HTTP probes passed) also confirmed `401` on `gis/ingest`, `gis/quality/assess`, `optimize/budget`, `water/irrigation`, and `ai/research`.
3. **Request Body Size Limits**
   - Standard route with `80 KB` JSON payload → **`413`** (enforces `64kb` default limit).
   - Ingestion route with `120 KB` JSON payload → **`400`** (passes the `3mb` ingestion parser; rejected cleanly by Zod schema validation).
4. **SSE Concurrent Subscriber Cap**
   - `50` simultaneous event stream connections opened (`MAX_SSE_SUBSCRIBERS = 50`).
   - Subscriber `#51` rejected with HTTP **`429`**.
   - **Minor Runtime Notice:** Opening 50 concurrent SSE streams logged `MaxListenersExceededWarning: 11 event listeners added to [AsyncJobManager]` because Node's default listener warning threshold is `10`. This is non-fatal and does not block requests, but raising the emitter cap or multiplexing subscribers is a clean post-release polish item.
5. **Local Server Boot & Graceful Shutdown**
   - Production boot via `./node_modules/.bin/tsx server.ts`: **`4,209.6 ms`**.
   - Graceful `SIGTERM` shutdown: exited `code: 0` in **`67.6 ms`**.

---

## 3. Blocked Live Owner Acceptance Checks

The owner must run these checks directly after synchronizing the Windows checkout and deploying the updated Docker revision to staging:

1. **Firebase Authentication (`protean-cairn-24flp`)**
   - Sign in using Google Sign-In as admin owner (`chandrasekharuppu4438@gmail.com`) and verify session persistence across reload.
   - Sign in as a non-admin test account (viewer/analyst) and confirm sign-out cleanly clears protected state.
2. **Firestore RBAC & Rules Parity**
   - Confirm deployed rules in `protean-cairn-24flp` for named database `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c` match local `firestore.rules`.
   - Verify admin writes succeed, analyst/viewer admin-only writes are denied, and unauthenticated reads/writes are rejected.
3. **Live Gemini Five-Request Concurrency / Soak Test**
   - Configure a valid server-side `GEMINI_API_KEY` on staging.
   - Execute 5 authenticated requests to `/api/v1/ai/chat/stream` (and test research/report endpoints), confirming grounded citations, no leaked server key in browser network responses, clean completion within `AI_TIMEOUT_MS` (`45000` ms default), and graceful error messaging if rate-limited.
