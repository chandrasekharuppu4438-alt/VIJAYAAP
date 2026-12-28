# VIJAYAAP — Production Go-Live Checklist (Chapter 4)

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Prepared (UTC):** 27 December 2026  
**Firebase Project:** `protean-cairn-24flp` · **Named Firestore Database:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`  
**Go-Live Policy:** Do NOT create paid GCP resources, modify production infrastructure, or deploy publicly until all mandatory owner release gates pass and explicit owner approval is granted.

---

## 1. Mandatory Release Gate Audit (Gates A–H)

| Gate | Requirement | Current Status | Factual Evidence & Required Action |
| :-: | :--- | :--- | :--- |
| **A** | Four-viewport visual acceptance (`1440×900`, `1280×800`, `768×1024`, `390×844`) | **`OWNER VALIDATION PENDING`** | Static audit confirmed `overflow-x-auto` on all `18/18` table-bearing components and responsive Tailwind grids; automated browser testing did not run (`PLAYWRIGHT_UNAVAILABLE`). Owner must complete visual check in Chrome/Edge DevTools. |
| **B** | Live Firebase Google Sign-In | **`OWNER VALIDATION PENDING`** | `FirebaseContext.tsx` and `firebase-applet-config.json` preserved untouched; owner must test live Google Sign-In on the authorized preview/staging URL. |
| **C** | Logout & session persistence | **`OWNER VALIDATION PENDING`** | `onAuthStateChanged` and `signOut(auth)` verified in code; owner must verify hard-refresh persistence and clean logout in a live browser. |
| **D** | Admin & Analyst RBAC enforcement | **`OWNER VALIDATION PENDING`** | `firestore.rules` (`15,834 B`, 6 collections, default-deny) preserved untouched; owner must test Admin (`chandrasekharuppu4438@gmail.com`) vs non-admin Analyst permissions live. |
| **E** | GCP billing & Cloud Run quotas | **`BLOCKED`** *(Owner Approval Required)* | No paid resources provisioned. Owner must verify active billing account, Cloud Run CPU/memory quotas, and Gemini API spend limits before deploying. |
| **F** | Gemini API Secret Manager configuration | **`BLOCKED`** *(Owner Approval Required)* | Verified server-only loading (`server.ts`, `CLEAN_IN_SRC`, `BUNDLE_SECRET_SCAN_CLEAN`) and active preview key (`geminiConfigured: true`). Production Secret Manager secret creation (`vijayaap-gemini-api-key`) awaits owner execution. |
| **G** | Firebase Authorized Domains | **`BLOCKED`** *(Owner Approval Required)* | Production Cloud Run / custom domain must be added in **Firebase Console (`protean-cairn-24flp`) → Authentication → Settings → Authorized Domains** once the target hostname is finalized. |
| **H** | Firestore backup & recovery readiness | **`BLOCKED`** *(Owner Approval Required)* | Source backup created (`backups/vijayaap-complete-backup-2026-12-27.tar.gz`, `618 KB`), and named database backup CLI (`--database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c'`) documented. Cloud Storage backup bucket & daily schedule await owner billing approval. |

---

## 2. Production Configuration Verification (13/13 Code & Container Checks Verified)

| # | Check | Status | Verified Artifact / Implementation |
| :-: | :--- | :--- | :--- |
| 1 | Node.js runtime compatibility | **PASS** | Verified on `Node.js v22.24.0` (`Dockerfile` uses `node:22-alpine`). |
| 2 | Production frontend build | **PASS** | `npm run build` compiles clean code-split SPA into `dist/`. |
| 3 | Express server startup | **PASS** | `server.ts` binds `0.0.0.0:PORT`, serves `dist/` + SPA fallback when `NODE_ENV=production`. |
| 4 | Cloud Run container port config | **PASS** | Reads `process.env.PORT || 3000`; `Dockerfile` exposes `3000`. |
| 5 | Health endpoint | **PASS** | `GET /api/v1/health` → `200 OK`, VIJAYAAP product metadata, `districtsCount: 26`. |
| 6 | Readiness endpoint | **PASS** | `GET /api/v1/ready` → `200 OK` (`ready: true`, boolean checks, zero secrets); wired into both `Dockerfile` and `docker-compose.yml` `HEALTHCHECK`. |
| 7 | Graceful shutdown | **PASS** | Added `SIGTERM` & `SIGINT` handler in `server.ts` (`startServer()`) calling `httpServer.close()` with an 8-second forced-exit safety timer (`unref()`) for Cloud Run's 10-second termination window. |
| 8 | CORS configuration | **PASS** | Explicit allowlist (`localhost:3000`, `127.0.0.1:3000`, `APP_URL`, comma-separated `CORS_ALLOWED_ORIGINS`); no wildcard `*`. |
| 9 | Application URL | **PASS** | `APP_URL` drives CORS origin allowlist and Power BI `.m` connector base URL. |
| 10 | Gemini secret mounting | **PASS** | Strictly server-side (`process.env.GEMINI_API_KEY`); never bundled into `dist/`. |
| 11 | Firebase configuration | **PASS** | `firebase-applet-config.json` copied into container; `firestore.rules` preserved untouched. |
| 12 | Structured error handling | **PASS** | Zod `400` validation, explicit JSON `404` on unknown `/api/*`, `413` on `>64kb`, sanitized JSON `500` catch-all handler (zero stack traces). |
| 13 | Logging & monitoring | **PASS** | Structured console startup/shutdown/error logs + Prometheus `GET /api/v1/metrics` (`text/plain; version=0.0.4`). |

---

## 3. Controlled 10-Step Production Deployment Order

Execute **strictly in order**. **STOP at Step 6** until explicit owner approval is recorded:

1. **Verify Staging Environment:** Confirm `npm run lint`, `npm test` (`114/114`), `npm run build`, `bun audit` (`0` vulns), and owner 4-viewport visual spot-check on staging/preview.
2. **Verify Firebase Authentication & Permissions:** Owner completes live Google Sign-In, Logout, Session Persistence, and Admin vs Analyst RBAC checks (`docs/handover/VIJAYAAP_FINAL_RELEASE_ACCEPTANCE_REPORT.md`, Section 11.2).
3. **Verify Secrets & Production Environment Variables:** Mount `GEMINI_API_KEY` in Google Secret Manager; set `NODE_ENV=production`, `APP_URL`, `CORS_ALLOWED_ORIGINS`, `AI_TIMEOUT_MS=45000`.
4. **Verify Database Backup:** Create owner-approved Cloud Storage bucket and run an initial pre-launch export of named Firestore database `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`.
5. **Verify Cloud Run Configuration & Billing:** Confirm GCP billing account, Cloud Run region (`asia-east1` or `asia-south1`), CPU/memory limits (`2 vCPU / 1 GiB`), `max-instances`, and Gemini API budget alerts.
6. **STOP — Obtain Explicit Owner Approval:** Written sign-off from project owner (`chandrasekharuppu4438@gmail.com`) authorizing production spend and public deployment.
7. **Deploy to Cloud Run (Only After Step 6 Approval):** Deploy container image with `--set-secrets GEMINI_API_KEY=vijayaap-gemini-api-key:latest` and add deployed domain to Firebase Authorized Domains.
8. **Verify Production Health & Readiness Endpoints:**
   - `curl -fsS https://<PROD_DOMAIN>/api/v1/health`
   - `curl -fsS https://<PROD_DOMAIN>/api/v1/ready` (`ready: true`, `districtsCount: 26`, `geminiConfigured: true`)
9. **Run Post-Deployment Smoke Tests:** Verify `/` loads, 26 districts render, PDF/Excel/CSV downloads succeed with `vijayaap-*` filenames, live AI returns grounded citations, and Admin Google Sign-In works.
10. **Document Release Version & Rollback Revision:** Record Cloud Run revision ID, image digest, timestamp, and previous healthy revision for instant traffic rollback (`VIJAYAAP_ROLLBACK_AND_RECOVERY_GUIDE.md`).
