# VIJAYAAP — Chapter 9 Controlled Migration & Rollback Plan

**Release Candidate:** `VIJAYAAP-Unified-RC-9.0.0`  
**Current Deployment State:** Isolated inside `/ch9/` — **NOT yet cut over to production**; frozen Chapters 1–5 root application remains live and untouched pending explicit owner approval.

---

## 1. Pre-Cutover Readiness Prerequisites

Before authorizing production promotion from `/ch9/` to primary port `3000`, the system owner must verify:
1. **Explicit Owner Sign-Off:** Written sign-off on `VIJAYAAP_CH9_FINAL_ACCEPTANCE_REPORT.md`.
2. **Production Environment Secrets Configured:**
   - `NODE_ENV=production`
   - `GEMINI_API_KEY` provisioned in server-side secret manager (never in frontend env vars)
   - `CH9_ALLOWED_ORIGINS` / `APP_URL` set to exact production HTTPS origin(s)
   - `ADMIN_EMAILS` confirmed (`chandrasekharuppu4438@gmail.com` or authorized government admin list)
3. **Live Interactive Firebase Sign-In Smoke Check:** Verify Google Sign-In popup in staging against Firebase project `protean-cairn-24flp` for both an `admin` account and an `analyst` account, confirming real RS256 ID token verification against `/api/v2/ai/tasks` and `/api/v2/admin/governance`.
4. **Snapshot Archive Verified:** Confirm `/backups/` and `/ch6/data/snapshots/v6.0.0-snapshot-manifest.json` pass `13/13` SHA-256 verification.

---

## 2. 10-Step Controlled Staged Cutover Procedure

| Step | Action | Verification Gate |
| :---: | :--- | :--- |
| 1 | Create a timestamped full workspace snapshot in `/backups/pre-ch9-cutover-<YYYYMMDD>/` | Archive checksum verified |
| 2 | Run full automated regression suite (`npm test`) | `26/26` suites, `150/150` tests pass |
| 3 | Rebuild `/ch9/dist/` (`npx vite build --config ch9/vite.config.ch9.ts`) | Exit `0`; zero secrets in `ch9/dist/assets/*.js` |
| 4 | Deploy unified RC to isolated staging slot (`CH9_PORT=3009`, `NODE_ENV=production`) | `GET /api/v2/health` returns `200` with `13/13` SHA-256 valid |
| 5 | Run live staging RBAC check with real Google Sign-In (`analyst` & `admin` accounts) | Analyst `201` run / `403` approve; Admin `200` approve & governance log |
| 6 | Verify all 12 preserved `/api/v1/*` workspaces and PDF/XLSX exports in staging | Zero console errors; exports valid |
| 7 | Confirm zero modifications required to existing `firestore.rules` or named DB `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c` | Existing Firestore reads/writes succeed unchanged |
| 8 | Switch reverse proxy / load balancer target (or `start` entrypoint after approval) from frozen `server.ts` to `ch9/server/unifiedServer.ts` on port `3000` | Zero-downtime blue/green traffic switch |
| 9 | Run post-cutover synthetic probes on `/api/v1/districts`, `/api/v2/health`, `/api/v2/districts`, and frontend shell | All return `200 OK`; `0` 5xx responses over 30-minute soak window |
| 10 | Archive post-cutover validation log and issue Go-Live Confirmation to client stakeholders | Signed release record stored |

---

## 3. Firestore Continuity & Optional Additive Collections

- **Zero Breaking Schema Changes:** Chapters 1–5 collections and `firestore.rules` remain **100% unchanged** during Chapter 9 cutover.
- **Additive Future Option:** Currently, Chapter 9 AI governance task records persist cleanly through the server-side governance store with Firebase RS256 caller verification. If multi-instance horizontal persistence of Chapter 9 AI governance audit logs in Firestore is desired post-cutover, an additive collection `v2_ai_governance_tasks` can be introduced in a separate owner-approved change using admin-only write rules, leaving all existing Chapters 1–5 collections untouched.

---

## 4. Instant Rollback Procedure (RTO < 2 Minutes, RPO = 0)

Because frozen Chapters 1–5 (`src/`, `server.ts`, `index.html`, `vite.config.ts`, `firestore.rules`) were **never modified or overwritten**, rolling back to the accepted Chapters 1–5 release is instantaneous and lossless:

1. **Reverse Proxy / Process Switch (Blue/Green):** Route port `3000` traffic back to frozen `server.ts` (and root `dist/` built from `vite.config.ts`) and stop `ch9/server/unifiedServer.ts`.
2. **Verify Frozen Baseline Health:**
   - `GET /api/v1/districts` returns `200 OK` (26 districts).
   - Root frontend loads all 12 original workspaces with Firebase Auth and named Firestore database intact.
3. **Data Preservation Guarantee:** Because `/ch9/` never alters `firestore.rules`, existing Firestore documents, or `/ch6/` raw datasets, rollback incurs **zero data loss (`RPO = 0`)** and completes in **under 2 minutes (`RTO < 2 min`)**.

### Automatic Rollback Triggers
Initiate immediate rollback if any of the following occur during the 30-minute post-cutover soak window:
- `GET /api/v2/health` reports any SHA-256 dataset integrity mismatch (`< 13/13`).
- Sustained HTTP `5xx` error rate exceeds `1%` on either `/api/v1/*` or `/api/v2/*`.
- Any authenticated `admin` or `analyst` encounters unexpected Firebase RS256 verification failures due to clock skew or certificate fetch errors.
- Any regression is detected in PDF/XLSX/CSV export generation or any of the 12 original workspaces.
