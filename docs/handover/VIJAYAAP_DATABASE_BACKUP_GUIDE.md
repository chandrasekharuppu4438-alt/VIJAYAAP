# VIJAYAAP — Database Backup & Recovery Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Database Engine:** Google Cloud Firestore (Zero PostgreSQL)  
**Firebase Project ID:** `protean-cairn-24flp`  
**Named Firestore Database ID:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`

> **Critical Configuration Note:** VIJAYAAP uses a **named** Firestore database (`ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`), NOT `(default)`. Always pass `--database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c'` on every export and restore command.

---

## 1. Backup Scope

### A. Cloud Firestore Collections (Dynamic User & Governance Data)
| Collection | Contents | RPO Target |
| :--- | :--- | :---: |
| `/userProfiles` | Registered Analyst/Researcher/Admin profiles | 24 hours |
| `/admins` | Authorized Administrator UID grants | 24 hours |
| `/scenarios` | Saved 2047 Digital Twin scenarios | 24 hours |
| `/riskReviews` | District risk review audit trail | 24 hours |
| `/datasetUploads` | Official dataset SHA-256 provenance manifests | 24 hours |
| `/districtOverrides` | Admin-verified official district metric overrides | 24 hours |

### B. Application Source & Configuration Archive (Static Code & Rules)
- Verified pre-handover workspace archive created on `2026-12-27`:
  - **File:** `backups/vijayaap-complete-backup-2026-12-27.tar.gz` (`618 KB`, excluded from Git via `.gitignore`)
  - **SHA-256:** `64d924e88d9ca29077ef8eda35dbb72cd7b3640fd427b5efb5ebffa7ac1dcb03`
  - **Includes:** All `src/`, `server.ts`, `tests/`, `docs/`, `firestore.rules`, `firebase-applet-config.json`, `package.json`, `bun.lock`, `Dockerfile`, and `docker-compose.yml`.

---

## 2. Manual & Automated Firestore Backups (Owner-Approved GCP Bucket Required)

> Do NOT provision paid Cloud Storage buckets or Cloud Scheduler jobs without owner billing approval.

### One-Time Bucket Setup (Same Region as Firestore)
```bash
gcloud storage buckets create gs://<YOUR_VIJAYAAP_BACKUP_BUCKET> \
  --project=protean-cairn-24flp \
  --location=asia-south1 \
  --uniform-bucket-level-access

# Optional: Enable 90-day lifecycle retention rule to control storage cost
```

### On-Demand Full Database Export
```bash
gcloud firestore export gs://<YOUR_VIJAYAAP_BACKUP_BUCKET>/firestore/$(date -u +%Y-%m-%dT%H%M%SZ) \
  --project=protean-cairn-24flp \
  --database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c'
```

### Scheduled Daily Backup (Firestore Native Schedule)
```bash
gcloud firestore backups schedules create \
  --project=protean-cairn-24flp \
  --database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c' \
  --recurrence=daily \
  --retention=14d
```

---

## 3. Recovery & Restore Procedure

### Standard Full Restore (From Cloud Storage Export)
```bash
# 1. Verify target backup directory exists
gcloud storage ls gs://<YOUR_VIJAYAAP_BACKUP_BUCKET>/firestore/<TIMESTAMP>/

# 2. Import into the named Firestore database (overwrites matching document IDs; does not delete newer docs)
gcloud firestore import gs://<YOUR_VIJAYAAP_BACKUP_BUCKET>/firestore/<TIMESTAMP> \
  --project=protean-cairn-24flp \
  --database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c'
```

### Selective Collection Restore (e.g. Only `districtOverrides` and `datasetUploads`)
```bash
gcloud firestore import gs://<YOUR_VIJAYAAP_BACKUP_BUCKET>/firestore/<TIMESTAMP> \
  --project=protean-cairn-24flp \
  --database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c' \
  --collection-ids=districtOverrides,datasetUploads
```

### Security Rules Recovery
If `firestore.rules` is accidentally modified in the Firebase Console, re-deploy the verified repository rules (after owner review):
```bash
firebase deploy --only firestore:rules --project protean-cairn-24flp
```

---

## 4. Quarterly Restore Drill Checklist
1. Export latest backup to a dedicated staging database (never overwrite production during drills).
2. Verify document counts across all 6 collections (`userProfiles`, `admins`, `scenarios`, `riskReviews`, `datasetUploads`, `districtOverrides`).
3. Confirm SHA-256 hashes in `/datasetUploads` match original ingestion manifests.
4. Record restore duration (target RTO: `< 30 minutes`) in the operations log.
