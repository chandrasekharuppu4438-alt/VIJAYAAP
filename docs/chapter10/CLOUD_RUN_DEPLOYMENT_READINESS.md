# VIJAYAAP — Chapter 10 Google Cloud Run Deployment Readiness

**Target Platform:** Optional Google Cloud Run single-service deployment (containerized via root `/Dockerfile`)  
**Provisioning / Deployment Status:** **NOT EXECUTED** — no paid cloud resources created, no public deployment triggered, awaiting explicit owner approval.

---

## 1. Container & Cloud Run Contract Compatibility

| Requirement | Status | Verification Evidence |
| :--- | :---: | :--- |
| Stateless HTTP container listening on `0.0.0.0:$PORT` | **READY** | `server.ts` reads `process.env.PORT \|\| 3000` and binds `0.0.0.0` |
| Multi-stage production Dockerfile (`node:22-alpine`, non-root `USER node`) | **READY** | `/Dockerfile` verified (`CMD ["npx", "tsx", "server.ts"]`) |
| Graceful `SIGTERM` / `SIGINT` shutdown | **FIXED IN CH10** | Closes `httpServer` cleanly within `10 s` cap (measured `0.87 ms` idle close) |
| Startup / Readiness Probe | **READY (FIXED IN CH10)** | `GET /api/v1/ready` (`200 OK`, checks `districtsLoaded`, `ragIndexReady`, `geminiConfigured`) |
| Liveness Probe | **READY** | `GET /api/v1/health` (`200 OK`, lightweight JSON) |
| Memory & CPU Sizing | **READY** | Observed RSS `268.7 MB` / heap `59.5 MB` → recommended `1 vCPU`, `1 GiB RAM` (`min-instances=0`, `max-instances=3` for cost guard) |
| Prometheus Metrics Endpoint | **READY** | `GET /api/v1/metrics` (`text/plain; version=0.0.4`, `3.51 ms`) |
| Cloud Logging | **READY** | Structured stdout/stderr logs; sanitized AI error responses |
| Secret Manager Integration | **REQUIRED AT DEPLOY** | Mount `GEMINI_API_KEY` from GCP Secret Manager (never bake into image or `--set-env-vars` plaintext) |
| Named Firestore Connectivity | **PRESERVED** | Client SDK connects directly to `protean-cairn-24flp` / `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c` |
| In-Memory Job Queue Caveat | **DISCLOSED** | `AsyncJobManager` is process-local; keep `--max-instances=1` if relying on cross-request job polling without external store |

---

## 2. Owner-Approved Reference Cloud Run Commands (DO NOT Run Without Approval)

```bash
# 1. Build & push container image to Artifact Registry (substitute <PROJECT_ID> and <REGION>)
gcloud builds submit --tag <REGION>-docker.pkg.dev/<PROJECT_ID>/vijayaap/app:v10.0.0 .

# 2. Deploy to Cloud Run using Secret Manager (NO hardcoded keys)
gcloud run deploy vijayaap \
  --image <REGION>-docker.pkg.dev/<PROJECT_ID>/vijayaap/app:v10.0.0 \
  --region <REGION> \
  --platform managed \
  --service-account vijayaap-runner@<PROJECT_ID>.iam.gserviceaccount.com \
  --port 3000 \
  --cpu 1 \
  --memory 1Gi \
  --concurrency 80 \
  --min-instances 0 \
  --max-instances 1 \
  --timeout 60 \
  --set-env-vars "NODE_ENV=production,REQUIRE_API_AUTH=true,APP_URL=https://<SERVICE_URL>,AI_TIMEOUT_MS=45000" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest" \
  --allow-unauthenticated
```

*(Note: `--allow-unauthenticated` exposes only the static SPA and public read-only analytical endpoints; `/api/v1/ai/*`, `/api/v1/export/*`, `/api/v1/jobs` POST, and `/api/v1/data-quality/ingest` strictly require Firebase ID tokens because `REQUIRE_API_AUTH=true`.)*

---

## 3. Monitoring, Alerts, Backups & Rollback Procedure

- **Post-Deploy Probes:** Verify `GET /api/v1/health` (`200`), `GET /api/v1/ready` (`200`), and `GET /api/v1/does-not-exist` (`404` JSON).
- **Recommended Cloud Monitoring Alerts:** HTTP `5xx` rate `> 1%` over 5 min; container memory utilization `> 85%`; readiness probe failures `>= 2` consecutive; Gemini quota/billing budget alerts at `50%`, `80%`, `100%`.
- **Scheduled Firestore Backups:** Enable daily scheduled exports on named DB `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c` in GCP Console before go-live (owner billing approval required).
- **Instant Revision Rollback:**
  ```bash
  gcloud run services update-traffic vijayaap --region <REGION> --to-revisions <PREVIOUS_REVISION>=100
  ```
- **Firebase Authorized Domains:** Add the Cloud Run `*.run.app` or custom domain to Firebase Auth Authorized Domains prior to live sign-in testing.
