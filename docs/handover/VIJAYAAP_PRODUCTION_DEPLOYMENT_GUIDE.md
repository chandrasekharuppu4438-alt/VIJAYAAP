# VIJAYAAP — Production Deployment Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Version / Target Handover:** Chapter 2 Client Handover (28 December 2026)  
**Architecture:** Unified Containerized Full-Stack SPA (React 19 + Vite 8 + Tailwind CSS v4) served by Express 4 on Node.js 22 + Existing Firebase Project (Zero PostgreSQL)

---

## 1. Verified Deployment Architecture

VIJAYAAP deploys as a single stateless Node.js 22 container that serves both the compiled Vite production frontend (`dist/`) and the `/api/v1/*` Express 4 REST/SSE backend on port `3000`:

```
Client Browser (HTTPS)
   │
   ├── Firebase Web SDK (firebase-applet-config.json)
   │      ├── Firebase Authentication (Google Sign-In)
   │      └── Cloud Firestore (ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c)
   │             └── Enforced by firestore.rules (6 RBAC collections, default-deny)
   │
   └── Google Cloud Run / Docker Container (Port 3000, Non-Root `node` User)
          ├── Express 4 Static File Server (`dist/`) + SPA Fallback
          ├── Express 4 REST & SSE API (`/api/v1/*`, JSON 404 for unknown `/api/*`)
          │      ├── Pure-TS Analytics, ML/SHAP/ETS/GCN, Phases 8–19 Simulators
          │      ├── Hybrid BM25 + Semantic RRF RAG + 16 Deterministic Tools
          │      ├── PDFKit / ExcelJS / Power BI Star Schema Exports
          │      └── Async Compute Queue + Prometheus `/api/v1/metrics`
          └── Server-Side Gemini API Client (`@google/genai`, `process.env.GEMINI_API_KEY`)
```

---

## 2. Deployment Files Audited in This Workspace

| File | Verified Configuration |
| :--- | :--- |
| `Dockerfile` | Multi-stage `node:22-alpine` build; installs production deps respecting `package.json` `"overrides"` (`unzipper@0.12.5`, `uuid@11.1.1`); copies `dist/`, `server.ts`, `src/`, `tsconfig.json`, `firebase-applet-config.json`; runs as non-root `USER node`; `HEALTHCHECK` polls `GET /api/v1/ready` every `30s`; entrypoint `npx tsx server.ts`. |
| `docker-compose.yml` | Service `vijayaap` (`container_name: vijayaap-platform`), port `3000:3000`, CPU limit `1.5`, memory limit `1024M`, `HEALTHCHECK` on `/api/v1/ready`. |
| `server.ts` | `trust proxy = 1`, `x-powered-by` disabled, `helmet`, explicit CORS origin allowlist, `64kb` JSON cap, tiered rate limits, explicit JSON `404` for unknown `/api/*`, sanitized catch-all JSON `500` error handler, static `dist/` serving when `NODE_ENV=production`. |
| `firebase-applet-config.json` | Existing Firebase Project `protean-cairn-24flp`, Auth Domain `protean-cairn-24flp.firebaseapp.com`, named Firestore database `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`. |
| `firestore.rules` | Hardened default-deny rules across 6 collections (`userProfiles`, `admins`, `scenarios`, `riskReviews`, `datasetUploads`, `districtOverrides`). |

---

## 3. Environment Variables & Secrets Configuration

Reference `.env.example` (never commit `.env` or real keys):

| Variable | Required | Scope | Production Storage | Description |
| :--- | :---: | :--- | :--- | :--- |
| `NODE_ENV` | Yes | Server | Cloud Run env var | Must be `production` to serve compiled `dist/`. |
| `PORT` | Yes | Server | Cloud Run injected / `3000` | HTTP listen port (`0.0.0.0`). |
| `APP_URL` | Yes | Server | Cloud Run env var | Canonical HTTPS URL (e.g. `https://vijayaap.ap.gov.in`); automatically added to CORS allowlist and Power BI `.m` template. |
| `CORS_ALLOWED_ORIGINS` | Optional | Server | Cloud Run env var | Comma-separated additional allowed origins (e.g. staging + custom domain). |
| `GEMINI_API_KEY` | Recommended | **Server-Only** | **Google Secret Manager** | Used exclusively by `server.ts` for live Gemini synthesis. Never exposed in client bundles. If omitted, `/api/v1/ai/chat/stream` gracefully falls back to deterministic Hybrid RAG synthesis. |
| `AI_TIMEOUT_MS` | Optional | Server | Cloud Run env var | Upstream Gemini deadline in ms (default `45000`). |

---

## 4. Production Security Checklist

- **Secrets Isolation:** Confirmed zero `GEMINI_API_KEY` references in `src/` (`CLEAN_IN_SRC`) and `dist/` (`BUNDLE_SECRET_SCAN_CLEAN`).
- **CORS Policy:** Same-origin allowed; cross-origin restricted strictly to `localhost:3000`, `127.0.0.1:3000`, `APP_URL`, and `CORS_ALLOWED_ORIGINS`.
- **Rate Limiting (15-min window):** `120` general `/api/v1/*`, `30` `/api/v1/ml/*`, `30` `/api/v1/export/*` & `/api/v1/jobs/*`, `15` `/api/v1/ai/*`.
- **Input & Payload Guards:** Strict Zod schemas on all query/body payloads + `64kb` JSON size cap.
- **Error & API Route Hygiene:** Unknown `/api/*` paths return JSON `404`; unhandled errors return sanitized JSON `500` without stack traces.
- **Dependency Security:** `bun audit` verified **`0 vulnerabilities across 607 packages`**.
- **Firebase Access Control:** Governed strictly by `firestore.rules`. **Live Google Sign-In & RBAC validation remains `OWNER PENDING` on the deployed domain.**

---

## 5. Step-by-Step Deployment Procedure (Execute Only After Owner Approval)

> **Release Gate:** Do NOT create paid cloud resources or publicly publish until the project owner approves GCP billing, quotas, and staging sign-off.

### Option A — Local / On-Premise Docker Deployment
```bash
# 1. Create production .env from template (populate real GEMINI_API_KEY and APP_URL)
cp .env.example .env

# 2. Build and launch container
docker compose up --build -d

# 3. Verify liveness and readiness
curl -fsS http://127.0.0.1:3000/api/v1/health
curl -fsS http://127.0.0.1:3000/api/v1/ready
```

### Option B — Google Cloud Run Deployment
```bash
# 1. Store GEMINI_API_KEY securely in Google Secret Manager (one-time)
printf '%s' "$GEMINI_API_KEY" | gcloud secrets create vijayaap-gemini-api-key --data-file=-

# 2. Deploy containerized service (owner-approved region, billing & quotas required)
gcloud run deploy vijayaap \
  --source . \
  --region asia-east1 \
  --port 3000 \
  --memory 1Gi \
  --cpu 2 \
  --min-instances 0 \
  --max-instances 10 \
  --set-env-vars NODE_ENV=production,APP_URL=https://<YOUR_CLOUD_RUN_OR_CUSTOM_DOMAIN>,AI_TIMEOUT_MS=45000 \
  --set-secrets GEMINI_API_KEY=vijayaap-gemini-api-key:latest \
  --allow-unauthenticated
```

### Post-Deploy Mandatory Steps
1. **Authorize Domain in Firebase Console:** Navigate to **Firebase Console (`protean-cairn-24flp`) → Authentication → Settings → Authorized Domains** and add the deployed Cloud Run / custom domain.
2. **Configure Cloud Run Health Probes:**
   - Liveness probe: `GET /api/v1/health`
   - Startup / Readiness probe: `GET /api/v1/ready` (`200 OK` confirms 26 districts loaded, RAG index ready, Firebase config present, and boolean Gemini status).
3. **Configure Prometheus / Cloud Monitoring Scrape:** Scrape `GET /api/v1/metrics` every `30s`; alert if `ap_econ_http_errors_5xx_total` rate exceeds `1%` over 5 minutes.
4. **Owner Live Auth Validation:** Sign in via Google Authentication as both Admin (`chandrasekharuppu4438@gmail.com`) and a non-admin Analyst to verify Firestore RBAC enforcement before announcing public availability.
