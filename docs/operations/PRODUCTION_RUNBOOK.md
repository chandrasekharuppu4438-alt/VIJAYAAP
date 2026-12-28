# VIJAYAAP — Production Operations, Observability & Backup Runbook

**Application:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Runtime:** Node.js 22 (Express 4 + Vite 8 Static Bundle)  
**Cloud Persistence:** Firebase Firestore (`ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`, Project `protean-cairn-24flp`) + Firebase Authentication (Zero PostgreSQL)

---

## 1. Container & Cloud Run Deployment

### Build & Run Locally with Docker
```bash
docker compose up --build -d
curl -sf http://127.0.0.1:3000/api/v1/ready
```

### Deploy to Google Cloud Run (Owner Approval Required)
```bash
gcloud run deploy vijayaap \
  --source . \
  --region asia-east1 \
  --port 3000 \
  --set-env-vars NODE_ENV=production,APP_URL=https://<YOUR_DOMAIN> \
  --set-secrets GEMINI_API_KEY=gemini-api-key:latest \
  --allow-unauthenticated
```

---

## 2. Environment & Secret Management

| Variable | Scope | Storage |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Server-only (`server.ts`) | Google Secret Manager / AI Studio Secrets |
| `APP_URL` | Server CORS & Power BI `.m` template | Runtime environment variable |
| `CORS_ALLOWED_ORIGINS` | Optional extra trusted frontend origins (comma-separated) | Runtime environment variable |
| `AI_TIMEOUT_MS` | Server Gemini request deadline (default `45000`) | Runtime environment variable |
| `firebase-applet-config.json` | Public web Firebase config (protected by `firestore.rules`) | Repository config |

**Never** place `GEMINI_API_KEY` in client `VITE_*` variables or commit `.env` files.

---

## 3. Observability & Prometheus Metrics

- **Liveness Probe:** `GET /api/v1/health`
- **Readiness Probe:** `GET /api/v1/ready`
- **Prometheus Metrics:** Scrape `GET /api/v1/metrics` (`text/plain; version=0.0.4`) on a 30s interval:
  - `ap_econ_uptime_seconds`: Process uptime gauge
  - `ap_econ_http_requests_total`: Total `/api/v1` requests handled
  - `ap_econ_http_errors_5xx_total`: Total 5xx responses (alert if rate > 1% over 5m)
  - `ap_econ_sse_subscribers`: Active real-time event SSE connections
  - `ap_econ_jobs_active`, `ap_econ_jobs_completed_total`, `ap_econ_jobs_failed_total`: Async compute queue health
  - `ap_econ_memory_heap_used_bytes`, `ap_econ_memory_rss_bytes`: Memory headroom

---

## 4. Automated Firebase Firestore Backups & Restore

Schedule a daily Cloud Scheduler export of VIJAYAAP's named Firestore database (`ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`, covering `/districtOverrides`, `/datasetUploads`, `/scenarios`, `/riskReviews`, `/userProfiles`, `/admins`):

```bash
gcloud firestore export gs://<YOUR_BACKUP_BUCKET>/firestore-backups/$(date +%Y-%m-%d) \
  --project=protean-cairn-24flp \
  --database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c'
```

### Restore Verification Procedure
```bash
gcloud firestore import gs://<YOUR_BACKUP_BUCKET>/firestore-backups/<YYYY-MM-DD> \
  --project=protean-cairn-24flp \
  --database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c'
```

Deploy updated Firestore security rules after any rule change (owner approval required):
```bash
firebase deploy --only firestore:rules --project protean-cairn-24flp
```

---

## 5. Quality Gates & Rollback

Before every production release, CI must pass:
1. `npm run lint` (`tsc --noEmit`)
2. `npm test` (22 Vitest + Supertest suites, 114 tests)
3. `npm run build` (`vite build`)
4. `bun audit` (`0` vulnerabilities)

To roll back a Cloud Run revision immediately:
```bash
gcloud run services update-traffic vijayaap \
  --region asia-east1 \
  --to-revisions=<PREVIOUS_HEALTHY_REVISION>=100
```
