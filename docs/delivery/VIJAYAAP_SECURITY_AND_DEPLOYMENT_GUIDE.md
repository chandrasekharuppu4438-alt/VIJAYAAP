# VIJAYAAP — Security & Deployment Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Target Delivery Date:** 28 December 2026  
**Deployment Model:** Containerized Node.js 22 + Express 4 Full-Stack SPA (Google Cloud Run / Docker) + Existing Firebase Project (Zero PostgreSQL)

---

## 1. Security Architecture & Controls

### 1.1 Secrets & Client-Bundle Isolation
- `GEMINI_API_KEY` is read strictly on the server (`server.ts`) via `process.env.GEMINI_API_KEY`. It is never imported into `src/` client modules and is never injected into Vite's client environment (`VITE_*` is not used for secrets).
- `/api/v1/ready` reports only a boolean (`geminiConfigured: true | false`) and never returns secret values, partial keys, or environment dumps.
- A post-build scan of `dist/` confirmed zero occurrences of `GEMINI_API_KEY`, private keys, GitHub tokens, or service-account credentials (`BUNDLE_SCAN_CLEAN`).

### 1.2 HTTP, API & Export Hardening (`server.ts` & Client Exports)
- **Security Headers:** `helmet` middleware active; `X-Powered-By` disabled; `trust proxy` set to `1` for Cloud Run / reverse-proxy IP attribution.
- **CORS Policy:** Same-origin requests permitted; cross-origin requests restricted to explicit allowlist (`APP_URL` and comma-separated `CORS_ALLOWED_ORIGINS`).
- **Rate Limiting:** Tiered 15-minute rate limits (`120` general, `30` ML & exports/jobs, `15` AI endpoints).
- **Input & Payload Guards:** `64kb` JSON body limit and strict Zod schemas on all API query/body inputs.
- **Error Sanitization:** Catch-all Express error middleware returns sanitized JSON (`500` internal error) without exposing stack traces or internal file paths.
- **Spreadsheet Export Safety:** Both server-side Power BI CSV feeds (`server.ts`) and client-side Executive Matrix CSV exports (`ExecutiveDashboard.tsx`) neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) before writing cells.
- **Static Code Hygiene:** Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval()`, `new Function()`, `window.alert()`, or `window.open()` sinks in `src/`.

### 1.3 Firebase Authentication & Firestore Rules
- **Existing Project Preserved:** Uses the existing Firebase configuration in `firebase-applet-config.json` (`projectId: protean-cairn-24flp`, database `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`). No replacement Firebase project was provisioned.
- **Firestore Security Rules (`firestore.rules`):**
  - Default-deny catch-all rule (`allow read, write: if false`).
  - Email verification required (`request.auth.token.email_verified == true`) for all writes and published overrides.
  - Strict field-set (`hasAll` + `hasOnly`), type, range, and immutability checks on all 6 collections (`userProfiles`, `admins`, `scenarios`, `riskReviews`, `datasetUploads`, `districtOverrides`).
  - Role escalation prevented: owners cannot modify their own `role` field; only verified admins can approve dataset manifests or publish district overrides.
- **Validation Status:** Live Google Sign-In and Admin/Analyst RBAC testing in a real browser remains **DEFERRED — OWNER VALIDATION REQUIRED**.

### 1.4 Dependency Audit Summary (`bun audit`)
Two transitive advisories previously present under `exceljs@4.4.0` were resolved via `package.json` `"overrides"` and updated in `bun.lock`:

| Package | Previous Version | Patched Version | Verification |
| :--- | :--- | :--- | :--- |
| `unzipper` (via `exceljs`) | `0.10.14` (High advisory `<=0.12.4`) | **`0.12.5`** | Resolved; CJS compatibility verified with `exceljs` workbook generation & loading tests. |
| `uuid` (via `exceljs`) | `8.3.2` (Moderate advisory `<11.1.1`) | **`11.1.1`** | Resolved; CJS compatibility verified (`require('uuid').v4`). |

- **Post-Fix `bun audit` Result:** **`No vulnerabilities found (checked 607 packages)`**.
- **Complete Source Backup:** `backups/vijayaap-complete-backup-2026-12-27.tar.gz` (`618 KB`, SHA-256 `64d924e88d9ca29077ef8eda35dbb72cd7b3640fd427b5efb5ebffa7ac1dcb03`, excluded via `.gitignore`).

---

## 2. Environment Variables

Configure via `.env` (local) or Google Cloud Secret Manager / Cloud Run environment variables (production). Never commit real secrets; refer to `.env.example`:

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `3000` | HTTP listen port (Cloud Run injects `PORT`; container defaults to `3000`). |
| `NODE_ENV` | Prod | `development` | Set to `production` to serve compiled `dist/` static assets. |
| `APP_URL` | Prod | — | Primary deployed HTTPS origin added to CORS allowlist. |
| `CORS_ALLOWED_ORIGINS` | Optional | — | Comma-separated additional allowed origins (e.g., staging/custom domain). |
| `GEMINI_API_KEY` | Recommended | — | Server-side Gemini API key for live AI streaming/synthesis. If omitted, `/api/v1/ai/chat/stream` falls back gracefully to deterministic Hybrid RAG synthesis. |
| `AI_TIMEOUT_MS` | Optional | `45000` | Upstream Gemini request timeout in milliseconds. |

---

## 3. Local Build & Production Startup

```bash
# 1. Install dependencies
npm install

# 2. Type-check and run full test suite (22 suites, 112 tests)
npm run lint
npm test

# 3. Build optimized production frontend bundle into dist/
npm run build

# 4. Start production server (serves dist/ + /api/v1/* on port 3000)
NODE_ENV=production npm start
```

Verify liveness and readiness locally:
```bash
curl -fsS http://127.0.0.1:3000/api/v1/health
curl -fsS http://127.0.0.1:3000/api/v1/ready
```

---

## 4. Docker & Google Cloud Run Deployment

### 4.1 Container Build (`Dockerfile`)
- Multi-stage build on `node:22-alpine` with non-root runtime user (`vijayaap`).
- Resilient dependency installation supporting both `package-lock.json` and `bun.lock` workspaces.
- Built-in `HEALTHCHECK` polling `GET /api/v1/ready` every 30 seconds.

```bash
# Build and run locally with Docker Compose
docker compose up --build -d
```

### 4.2 Pre-Publish Checklist (Owner Sign-Off Required)
Before deploying publicly to Google Cloud Run or enabling public access:
1. **Billing & Quotas:** Confirm active GCP billing account, Cloud Run service quotas, and Gemini API rate/spend caps.
2. **Secrets:** Store `GEMINI_API_KEY` in Google Secret Manager and mount as an environment variable on the Cloud Run service (never bake into the container image).
3. **Firebase Authorized Domains:** Add the Cloud Run / custom domain URL to **Firebase Console → Authentication → Settings → Authorized Domains**.
4. **Live Firebase RBAC Validation:** Sign in with both an Admin account and a standard Analyst account to verify `userProfiles`, `scenarios`, `riskReviews`, `datasetUploads`, and `districtOverrides` enforcement in Firestore.
5. **Firestore Backups:** Schedule daily automated Firestore exports to a versioned Cloud Storage bucket (see `docs/operations/PRODUCTION_RUNBOOK.md`).
6. **Public Publishing Hold:** Do not publicly publish the application until the project owner completes staging validation and approves release.
