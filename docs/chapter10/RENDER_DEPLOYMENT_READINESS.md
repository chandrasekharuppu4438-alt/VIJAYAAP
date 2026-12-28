# VIJAYAAP — Chapter 10 Render Deployment Readiness

**Target Service URL (Existing):** `https://vijayaap.onrender.com`  
**Deployment Status:** **NOT MODIFIED / NOT REDEPLOYED** (live browser QA of Render URL is performed separately by the owner; this audit inspects repository configuration only)

---

## 1. Repository Deployment Configuration Inspection

| Configuration Item | Actual Repository Value | Readiness Finding |
| :--- | :--- | :---: |
| **Architecture** | Single-service combined React SPA + Express backend (`Dockerfile`) | **READY** |
| **Base Image** | `node:22-alpine` (multi-stage builder + runner, runs as `USER node`) | **READY** |
| **Startup Command (`Dockerfile:37`)** | `CMD ["npx", "tsx", "server.ts"]` | **READY** (avoids Node 22 native TS extensionless-import failure) |
| **Package `start` Script (`package.json:9`)** | `"start": "node server.ts"` | **DEFECT:** Fails on Node `v22.24.0` (`ERR_MODULE_NOT_FOUND` on `src/ml/pcaKmeans`). Always deploy using **Docker runtime** (`Dockerfile`) rather than `npm start`! |
| **Port & Host Binding** | `PORT` env (default `3000`), binds `0.0.0.0` | **READY** |
| **Healthcheck Endpoint (`Dockerfile:35`)** | `GET /api/v1/ready` (`interval=30s`, `timeout=5s`, `start-period=15s`, `retries=3`) | **FIXED IN CH10:** `/api/v1/ready` was missing in `server.ts` and has now been restored (`200 OK`, `134.10 ms`) |
| **Graceful Shutdown** | `SIGTERM` / `SIGINT` → `httpServer.close()` (`10 s` cap) | **FIXED IN CH10:** Added in `server.ts` for zero-downtime Render restarts |
| **Docker Compose Memory Limit** | `1024M`, `cpus: 1.5` | Fits comfortably (observed RSS `268.7 MB`, heap `59.5 MB`) |
| **Build Context Check** | `Dockerfile` copies `dist`, `server.ts`, `src`, `tsconfig.json`, `firebase-applet-config.json*` | **READY** (ensure `firebase-applet-config.json` is excluded from public repos or injected safely; contains only public web SDK config) |

---

## 2. Required Render Environment Variables

| Variable | Required in Prod? | Value Guidance (Never Commit Secrets) |
| :--- | :---: | :--- |
| `NODE_ENV` | **Yes** | `production` |
| `REQUIRE_API_AUTH` | **Yes** | `true` (**server refuses to boot without this in production**) |
| `PORT` | Optional | Automatically set by Render (server reads `process.env.PORT \|\| 3000`) |
| `APP_URL` | **Yes** | `https://vijayaap.onrender.com` |
| `CORS_ALLOWED_ORIGINS` | Optional | Comma-separated additional HTTPS origins (if separate frontend domain used) |
| `GEMINI_API_KEY` | Yes (for live AI) | Set via Render Environment Secrets; if unset, SSE chat degrades to offline Hybrid RAG fallback |
| `AI_TIMEOUT_MS` | Optional | `45000` (default) |
| `FIREBASE_ADMIN_EMAILS` | Optional | Comma-separated extra admin emails (owner email already bootstrapped) |

---

## 3. Pre-Deploy Owner Checklist for Render

1. Configure Render Health Check Path to **`/api/v1/ready`** (now returns `200 OK` after Chapter 10 fix).
2. Confirm `vijayaap.onrender.com` is listed in Firebase Console → Authentication → Authorized Domains (`protean-cairn-24flp`).
3. Verify `REQUIRE_API_AUTH=true`, `NODE_ENV=production`, `APP_URL=https://vijayaap.onrender.com`, and `GEMINI_API_KEY` are set in Render dashboard.
4. Keep Render runtime set to **Docker** (using root `Dockerfile`), **not** raw `npm start`.
5. Remember: **No code was pushed and Render was NOT modified or redeployed during this task.**
