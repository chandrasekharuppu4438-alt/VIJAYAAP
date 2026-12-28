# VIJAYAAP — Rollback & Disaster Recovery Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Firebase Project:** `protean-cairn-24flp` · **Named Firestore Database:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`  
**Verified Source Backup:** `backups/vijayaap-complete-backup-2026-12-27.tar.gz` (`618 KB`, SHA-256 `64d924e88d9ca29077ef8eda35dbb72cd7b3640fd427b5efb5ebffa7ac1dcb03`)

---

## 1. Application Rollback (Zero-Data-Loss Traffic Shift)

### A. Google Cloud Run Instant Revision Rollback (Target RTO: `< 2 minutes`)
```bash
# 1. List recent revisions and identify the last known healthy revision
gcloud run revisions list \
  --service vijayaap \
  --region asia-east1

# 2. Shift 100% of production traffic back to the healthy revision
gcloud run services update-traffic vijayaap \
  --region asia-east1 \
  --to-revisions=<PREVIOUS_HEALTHY_REVISION>=100

# 3. Verify readiness immediately
curl -fsS https://<PROD_DOMAIN>/api/v1/ready
```

### B. Docker Compose Local / VM Rollback
```bash
# Restore prior image tag or extract verified source backup into a clean release directory
docker compose down
# Re-tag or rebuild from verified archive:
docker compose up --build -d
curl -fsS http://127.0.0.1:3000/api/v1/ready
```

---

## 2. Named Firestore Database Recovery

> Always specify `--database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c'` (never `(default)`). Never run destructive wipes without explicit owner authorization.

### Full Database Restore from Cloud Storage Export (Target RTO: `< 30 minutes`)
```bash
gcloud firestore import gs://<YOUR_VIJAYAAP_BACKUP_BUCKET>/firestore/<TIMESTAMP> \
  --project=protean-cairn-24flp \
  --database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c'
```

### Selective Collection Recovery (Targeted Fix)
```bash
gcloud firestore import gs://<YOUR_VIJAYAAP_BACKUP_BUCKET>/firestore/<TIMESTAMP> \
  --project=protean-cairn-24flp \
  --database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c' \
  --collection-ids=districtOverrides,datasetUploads
```

### Firestore Security Rules Recovery
```bash
# Re-deploy repository-verified firestore.rules (owner approval required)
firebase deploy --only firestore:rules --project protean-cairn-24flp
```

---

## 3. Source Code & Configuration Recovery from Backup Archive
1. Verify archive integrity before extraction:
   ```bash
   sha256sum backups/vijayaap-complete-backup-2026-12-27.tar.gz
   # Expected: 64d924e88d9ca29077ef8eda35dbb72cd7b3640fd427b5efb5ebffa7ac1dcb03
   ```
2. Extract into a clean directory, install dependencies (`bun install` / `npm install`), and re-verify quality gates (`npm run lint`, `npm test`, `npm run build`, `bun audit`).

---

## 4. Post-Recovery Verification Checklist
- [ ] `GET /api/v1/health` returns `200 OK` (`districtsCount: 26`).
- [ ] `GET /api/v1/ready` returns `200 OK` (`ready: true`, `ragIndexReady: true`, `firebaseConfigPresent: true`).
- [ ] `GET /api/v1/export/brief.pdf?districtId=visakhapatnam` and `workbook.xlsx?region=All` return valid binary downloads.
- [ ] Admin Google Sign-In restores `/scenarios`, `/riskReviews`, `/datasetUploads`, and `/districtOverrides` intact.
- [ ] Log rollback/recovery event, affected revision, and root cause in the incident ledger.
