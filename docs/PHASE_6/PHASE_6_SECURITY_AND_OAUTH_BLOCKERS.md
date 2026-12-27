# VIJAYAAP — Phase 6 Security & OAuth Blockers (`P6-F03`)

**Branch:** `phase-6/corrective-implementation`

## 1. Verified Security & Dependency Controls
- **`bun audit`:** `0` vulnerabilities (`610` packages checked, exit `0`).
- **API Auth & Zod:** `POST /api/v1/phase6/simulate` and `POST /api/v1/phase6/research-packet` enforce `requireFirebaseAuth` (`401` on missing/invalid/expired tokens) and Zod input bounds (`400`).
- **Secret Protection:** `GEMINI_API_KEY` remains strictly server-side; `0` secret matches in `dist/assets/*.js`.

## 2. Outstanding Blocker — `P6-F03` (**BLOCKED**)
Live staging Google Sign-In, Firebase ID-token issuance/refresh, session persistence across reload, logout rejection, and interactive staging Analyst/Admin RBAC remain **BLOCKED** because:
1. Staging deployment URL (`STAGING_URL`) and `.env.staging` are unavailable.
2. Chrome remote debugging (`DevToolsActivePort`) and staging Google OAuth test credentials are unavailable.

## 3. Staging Acceptance Procedure (Ready to Execute Once Staging Access Is Provided)
1. Enable Chrome remote debugging (`chrome://inspect/#remote-debugging`) and open `STAGING_URL`.
2. Sign in with staging Analyst Google account -> verify ID token, workspace access, reload persistence, and `403` on Admin-only `/api/v1/data-quality/ingest`.
3. Sign out -> verify protected `POST` routes return `401` and session storage is cleared.
4. Sign in with staging Admin account -> verify authorized Admin ingestion and audit logging.
