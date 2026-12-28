# VIJAYAAP — Administrator Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Audience:** Platform Administrators, State Planning Department Data Stewards, IT Security Leads  
**Firebase Project:** `protean-cairn-24flp` · **Firestore Database:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`

---

## 1. Access Tiers & Role-Based Permissions (`firestore.rules`)

VIJAYAAP enforces a strict three-tier access model governed exclusively by Firebase Authentication (Google Sign-In with verified email) and Cloud Firestore Security Rules (`firestore.rules`). Permissions cannot be bypassed from the browser.

| Role | Authentication Requirement | Permitted Actions | Explicitly Denied |
| :--- | :--- | :--- | :--- |
| **Guest (Unauthenticated)** | None | Full read-only analytical access to all 12 workspaces, Phases 12–19 studios, GIS map, ML Lab, AI Research, and PDF/Excel/CSV/Power BI exports. | Reading or writing any Firestore collection (default-deny rule). |
| **Analyst / Researcher** | Signed in via Google Sign-In (`email_verified == true`) | Read/update own `/userProfiles/{uid}` (`displayName`, `organization` only); create/rename/delete own `/scenarios/{id}`; create/update non-resolved `/riskReviews/{id}`; submit `/datasetUploads/{id}` with `validationStatus: "pending_review"`; read published `/districtOverrides/{districtId}`. | Escalating own `role`; reading other users' private profiles/scenarios/reviews; approving dataset manifests; creating/editing `/districtOverrides` or `/admins`. |
| **Administrator** | Verified email matching bootstrap admin (`chandrasekharuppu4438@gmail.com`) **OR** document present in `/admins/{uid}` | All Analyst capabilities + list/manage `/userProfiles`, grant/revoke `/admins/{uid}`, resolve/override `/riskReviews`, approve/reject `/datasetUploads`, and create/update/publish/delete `/districtOverrides/{districtId}`. | Updating `/admins/{uid}` in place (immutable audit design; revoke & re-grant instead) or writing fields outside strict schema allowlists. |

> **Owner Validation Notice:** Live Google Sign-In and Admin/Analyst RBAC testing against the live Firebase project remain **OWNER PENDING** until validated on the deployed domain.

---

## 2. Managing Administrators & User Profiles

1. **Bootstrap Administrator:** Defined in `firestore.rules` (`chandrasekharuppu4438@gmail.com`).
2. **Granting Additional Administrators:** Create a document at `/admins/{targetUid}` containing exact schema fields:
   - `uid`: target user's Firebase Auth UID (matches document ID)
   - `grantedBy`: granting admin's UID
   - `createdAt`: server timestamp (`request.time`)
3. **Revoking an Administrator:** Delete `/admins/{targetUid}` and update `/userProfiles/{targetUid}.role` back to `'analyst'` or `'researcher'`.
4. **Role Hygiene:** Never share Admin credentials; review `/admins` membership quarterly.

---

## 3. Data Governance & Official Dataset Ingestion

VIJAYAAP ships with calibrated 2024–25 analytical baselines for all 26 districts and official 2007 vs 2019 Livestock Census records preserved at the 13-district geography. Three external datasets remain explicitly disclosed as pending official ingestion:
1. Official SOI / APSAC district & mandal GeoJSON polygons.
2. Official 26-district livestock disaggregation.
3. Official district-level fiscal actuals.

### How Administrators Ingest & Verify Official Updates
- **Official District Metric Overrides (`/districtOverrides/{districtId}`):**
  1. Open **Policy & AI Research** (or **BI & Exports** Official CSV Importer).
  2. Download the canonical CSV template, verify values against official AP Directorate of Economics & Statistics (DES) publications, and compute/verify the SHA-256 checksum.
  3. Submit the manifest to `/datasetUploads/{uploadId}` and mark `validationStatus: "verified_official"`.
  4. Publish verified district metrics to `/districtOverrides/{districtId}` with `sourceRef`, `referenceYear`, and `isPublished: true`. Note that `firestore.rules` enforces `nddpCurrentCr <= gddpCurrentCr`, valid slug format, and valid percentage bounds (`0–100%`).
- **Official GIS Boundaries (`.geojson`):** Upload verified EPSG:4326 SOI/APSAC district GeoJSON inside the **GIS & Spatial Map** workspace to replace schematic polygons in-session.

---

## 4. Scenario, Risk Review & Export Administration

- **Scenario Governance (`/scenarios`):** Analysts save 2047 Digital Twin scenarios scoped to their UID. Administrators can audit, rename, or remove stale scenarios.
- **Risk Review Escalations (`/riskReviews`):** Analysts create reviews (`acknowledged` or `escalated`). Once an Administrator marks a review `resolved`, non-admin owners can no longer modify that terminal record.
- **Executive Reports & Audit Trails:** Every PDF District Brief, 4-Page Cabinet Dossier PDF, 5-Sheet Excel Workbook, and Power BI Star Schema feed embeds a UTC generation timestamp, SHA-256 dataset hash (`X-Dataset-SHA256`), `2024–25` reporting period, and explicit external limitations disclosure.

---

## 5. Administrator Security Responsibilities

1. **Secret Rotation:** Rotate `GEMINI_API_KEY` in Google Secret Manager every 90 days (or immediately on suspected exposure); never store secrets in `.env` committed to source control or in browser code.
2. **Authorized Domains:** Keep **Firebase Console → Authentication → Authorized Domains** restricted strictly to approved staging/production hostnames.
3. **CORS Allowlist:** Keep `APP_URL` and `CORS_ALLOWED_ORIGINS` restricted to exact HTTPS production origins (no wildcard `*`).
4. **Monitoring & Rate Limits:** Monitor `GET /api/v1/ready` and Prometheus `GET /api/v1/metrics` (`ap_econ_http_errors_5xx_total`); investigate sudden spikes in `429` rate-limit responses on `/api/v1/ai/*`.
5. **Backups:** Verify daily Firestore exports of database `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c` (see `VIJAYAAP_DATABASE_BACKUP_GUIDE.md`).
