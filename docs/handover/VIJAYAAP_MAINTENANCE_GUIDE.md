# VIJAYAAP — Operations & Maintenance Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Runtime:** Node.js 22 · Express 4 · React 19 · Vite 8 · Firebase Firestore & Auth  
**Maintenance Cadence:** Weekly / Monthly / Quarterly / Annual Official Data Cycles

---

## 1. Routine Operational Maintenance Schedule

| Cadence | Task | Verification Command / Target |
| :--- | :--- | :--- |
| **Daily (Automated)** | Verify `/api/v1/health`, `/api/v1/ready`, and Firestore scheduled backup completion | `GET /api/v1/ready` → `ready: true`, `districtsCount: 26` |
| **Weekly** | Review `/api/v1/metrics` error rates (`ap_econ_http_errors_5xx_total`), memory RSS, and Gemini API quota usage | 5xx rate `< 1%`; RSS well below `1024M` limit |
| **Monthly** | Run `bun audit`, `npm run lint`, `npm test`, and `npm run build`; review pending `/datasetUploads` | `0` security advisories; `22/22` suites passing; `0` TS errors |
| **Quarterly** | Rotate `GEMINI_API_KEY` in Secret Manager; audit `/admins` membership; perform staging Firestore restore drill | Documented rotation & restore RTO `< 30 min` |
| **Annual (DES Release)** | Ingest official AP Socio-Economic Survey updates, official SOI/APSAC boundaries, or new DAHD Livestock Census tables | Verified SHA-256 manifest + updated `referenceYear` |

---

## 2. Dependency Maintenance & Safe Upgrades

VIJAYAAP pins transitive overrides in `package.json` (`"overrides": { "unzipper": "^0.12.5", "uuid": "^11.1.1" }`) to keep `exceljs@4.4.0` free of known advisories while preserving CommonJS compatibility.

### Standard Update Procedure
1. Create a fresh source backup archive before changing dependencies.
2. Run `bun audit` to identify any newly published advisories.
3. Apply patch/minor upgrades cleanly and update `bun.lock` via `bun install`.
4. Run all 4 mandatory quality gates before deployment:
   ```bash
   npm run lint
   npm test
   npm run build
   bun audit
   ```
5. Verify live `.xlsx` workbook generation (`GET /api/v1/export/workbook.xlsx?region=All`) and PDF exports (`GET /api/v1/export/brief.pdf?districtId=visakhapatnam`).

---

## 3. Incident Response & Troubleshooting

| Symptom | Likely Cause | Immediate Diagnostic & Mitigation |
| :--- | :--- | :--- |
| `/api/v1/ai/chat/stream` returns **Offline Grounded Brief** | `GEMINI_API_KEY` missing or unset in server env | Verify `checks.geminiConfigured` on `GET /api/v1/ready`; remount Secret Manager key. Platform continues serving deterministic Hybrid RAG synthesis with zero downtime. |
| AI requests return `429` or `503` | Rate limit reached (`15` req / 15 min) or Gemini upstream quota | Wait for window reset or check Google Cloud Gemini quota/billing dashboard; increase `AI_TIMEOUT_MS` if needed. |
| Browser shows CORS error on `/api/v1/*` | Custom domain missing from `APP_URL` / `CORS_ALLOWED_ORIGINS` | Add exact `https://<domain>` origin to `CORS_ALLOWED_ORIGINS` in Cloud Run env vars and redeploy. |
| Google Sign-In popup fails with `auth/unauthorized-domain` | Hosting domain not whitelisted in Firebase | Add hostname under **Firebase Console (`protean-cairn-24flp`) → Authentication → Settings → Authorized Domains**. |
| Firestore write returns `PERMISSION_DENIED` | Unverified email, non-admin trying admin action, or invalid payload bounds | Verify user's `email_verified` status, `/admins/{uid}` grant, and `firestore.rules` schema constraints (never weaken rules to bypass). |
| Unknown `/api/*` path returns `404` JSON | Expected protection against invalid API paths | Verify exact endpoint path against `docs/delivery/VIJAYAAP_API_AND_INTEGRATION_GUIDE.md`. |

---

## 4. Rollback & Change Control

- **Cloud Run Instant Traffic Rollback:**
  ```bash
  gcloud run services update-traffic vijayaap \
    --region asia-east1 \
    --to-revisions=<PREVIOUS_HEALTHY_REVISION>=100
  ```
- **Source & Rules Integrity:** Never deploy unreviewed edits to `firestore.rules` or `src/data/apDistricts.ts`. Every data change must preserve 26-district rank continuity (`1..26`), zero `NaN`/`Infinity` metrics, and explicit disclosure of external official dataset limitations.
