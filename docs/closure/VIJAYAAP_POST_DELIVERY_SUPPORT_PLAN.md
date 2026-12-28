# VIJAYAAP — Post-Delivery Long-Term Support & Maintenance Plan

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform (`v1.0-rc`)  
**Scope:** Ongoing Operations, Security Patching, Backups, Incident Reporting, Support Workflow & Future Official Data Integration  
**Firebase Project / Database:** `protean-cairn-24flp` / `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`

---

## 1. Maintenance Responsibilities Matrix

| Role | Ongoing Responsibilities |
| :--- | :--- |
| **Client Platform Administrator** | User/Admin RBAC management (`/admins/{uid}`), reviewing & approving official `/datasetUploads`, publishing verified `/districtOverrides`, reviewing monthly data quality & usage. |
| **Cloud / DevOps Maintainer** | Monitoring `/api/v1/ready` & `/api/v1/metrics`, managing Cloud Run revisions & rollbacks, rotating `GEMINI_API_KEY` in Secret Manager, maintaining Firebase Authorized Domains & CORS allowlists, verifying daily Firestore backups. |
| **Application Maintainer** | Monthly `bun audit`, `npm run lint`, `npm test`, `npm run build`, applying safe dependency patches, maintaining `package.json` security overrides, and handling `SEV-1`–`SEV-4` bug fixes. |

---

## 2. Scheduled Maintenance & Backup Cadence

| Cadence | Operational Activity | Verification Criteria |
| :--- | :--- | :--- |
| **Continuous** | Cloud Monitoring uptime check on `GET /api/v1/ready` (`60s`) & Prometheus scrape on `GET /api/v1/metrics` (`30s`) | `200 OK`, `ready: true`, 5xx rate `< 1%`, RSS `< 750 MB` |
| **Daily** | Automated export of named Firestore database (`ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`) to versioned Cloud Storage bucket *(once owner-approved)* | Export operation status `SUCCESS`, 14-day minimum retention |
| **Monthly** | Security & dependency cycle: `bun audit`, `npm run lint`, `npm test`, `npm run build`, review Firebase Auth & Firestore denied-write logs | `0` unresolved High/Critical advisories; `22/22` test suites passing |
| **Quarterly** | Rotate `GEMINI_API_KEY` in Secret Manager; audit `/admins` membership; execute non-destructive staging Firestore restore drill | New secret active; restore RTO `< 30 min`; zero unauthorized admins |
| **Annual / Official Release** | Ingest updated AP Socio-Economic Survey, SOI/APSAC boundaries, DAHD Livestock Census, or AP Finance district fiscal actuals | Validated SHA-256 manifest; 26-district invariants pass `tests/dataIntegrity.test.ts` |

---

## 3. Security Updates & Dependency Upgrade Policy

1. Always snapshot a verified workspace backup archive (`tar.gz` + SHA-256) prior to upgrading dependencies.
2. Run `bun audit` monthly; patch High/Critical advisories within **72 hours** and Moderate advisories within **14 days**.
3. Preserve CommonJS compatibility overrides in `package.json` (`unzipper: ^0.12.5`, `uuid: ^11.1.1`) until upstream `exceljs` removes vulnerable transitive ranges.
4. Every upgrade must pass all 4 CI gates (`npm run lint`, `npm test`, `npm run build`, `bun audit`) plus live `.xlsx` and `.pdf` export smoke tests before promotion.

---

## 4. Incident Reporting, Recovery & Support Request Process

### Incident Escalation & Recovery
- Follow `docs/operations/go-live/VIJAYAAP_INCIDENT_RESPONSE_GUIDE.md` (`SEV-1` `< 15m`, `SEV-2` `< 1h`, `SEV-3` `< 4h`, `SEV-4` next cycle).
- For faulty releases, execute instant Cloud Run traffic rollback (`< 2 min` RTO) per `VIJAYAAP_ROLLBACK_AND_RECOVERY_GUIDE.md`.
- For corrupted Firestore records, run selective or full restore against `--database='ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c'` (never `(default)`).

### Standard Support Request Workflow
1. **Submit Ticket:** User or Administrator logs issue with UTC timestamp, workspace name, active district, browser/viewport, and observed error message (never include credentials).
2. **Triage & Classification:** Support lead checks `/api/v1/ready`, `/api/v1/metrics`, and Cloud Run logs, assigning `SEV-1`–`SEV-4` or Change Request (`CR`).
3. **Resolution & Verification:** Apply fix in staging, pass full Vitest + build + audit suite, obtain owner approval, deploy, and run post-deploy smoke tests.
4. **Closure:** Confirm resolution with requester and update operational changelog.

---

## 5. Future Official Data Integration Roadmap

VIJAYAAP is pre-engineered to absorb the 3 currently unavailable external datasets without code rewrites:
1. **Official SOI / APSAC District & Mandal Boundaries:** Upload verified `EPSG:4326` `.geojson` in **GIS & Spatial Map** (or replace bundled schematic geometry once officially licensed).
2. **Official 26-District Livestock Disaggregation:** Once DAHD / AP Animal Husbandry publishes certified 26-district totals, register SHA-256 manifest in `/datasetUploads` and add a dedicated 26-district series alongside the preserved 2007 vs 2019 13-district historical table.
3. **Official District-Level Fiscal Actuals:** Once AP Finance releases audited district revenue/expenditure tables, ingest via the SHA-256 Official CSV Importer and link into Phase 16 Fiscal Sustainability and the Executive Domain Strip.
