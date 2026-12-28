# VIJAYAAP v10.0.0 — Owner Acceptance Checklist

- **Project Owner:** `chandrasekharuppu4438@gmail.com`
- **Firebase Project:** `protean-cairn-24flp`
- **Named Firestore Database:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`
- **Decision Status:** `BLOCKED — OWNER EXECUTION REQUIRED`
- **Security Note:** Never paste API keys, tokens, passwords, or `.env` values into chat, reports, or Git commits.

---

## 1. Local Git Verification (Gate G1)

- [ ] Run `git status`, `git branch --show-current`, `git rev-parse HEAD`, `git remote -v`, `git diff --stat` inside `C:\Users\CHINNU\Documents\chiinu\OneDrive\Desktop\VIJAYA\VIJAYAAP-ANTIGRAVITY`.
- [ ] Confirm branch is `phase-6/corrective-implementation` and baseline commit is `10a57a619d4bdafff719088b253c733c58821983`.
- [ ] Review diff for `server.ts`, `ch8/tests/chapter8.validation.test.ts`, and `docs/chapter10/*`.
- [ ] Confirm no secrets or unrequested files are staged.

## 2. Firebase Auth & Firestore Verification (Live Owner Session)

- [ ] In Firebase Console (`protean-cairn-24flp`), verify Authorised Domains include `vijayaap.onrender.com` (and any approved custom HTTPS domain).
- [ ] Verify the named Firestore database `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c` is online and has the current `firestore.rules` deployed (matching the lint-clean workspace copy).
- [ ] Sign in to VIJAYAAP as Admin (`chandrasekharuppu4438@gmail.com`) and verify:
  - [ ] Admin-permitted reads/writes succeed.
  - [ ] Profile/session persists across page reload.
- [ ] Sign in with a non-admin Analyst test account and verify:
  - [ ] Read/allowed actions succeed.
  - [ ] Restricted admin actions are denied by Firestore rules and backend checks.
- [ ] Confirm unauthenticated browser/API requests cannot read private records or invoke protected `/api/v1/*` write/AI endpoints (`401`).
- [ ] Confirm automated or manual Firestore backup/export schedule is enabled in GCP before government onboarding.

## 3. Gemini API Production Soak Test (Server-Side Key Only)

- [ ] Confirm `GEMINI_API_KEY` is configured **only** in the server environment (Render Dashboard / Secret Manager) — **never** prefixed with `VITE_`.
- [ ] Execute 3–5 representative research queries through the authenticated UI (`POST /api/v1/ai/research`).
- [ ] Confirm each response:
  - [ ] Completes well under `AI_TIMEOUT_MS=45000`.
  - [ ] Includes policy/dataset citations and respects illustrative data disclaimers.
  - [ ] Does not echo environment variables or stack traces on malformed/adversarial inputs.
- [ ] Check server logs for zero `401`/`403`/quota errors and zero logged API keys.
- [ ] Verify graceful offline fallback behavior when Gemini is intentionally unreachable or key is absent in non-production testing.

## 4. Staging & Data Governance Sign-Off

- [ ] Complete all 12 manual browser QA items in `RENDER_STAGING_QA_REPORT.md`.
- [ ] Acknowledge `60.6 / 100` data quality scorecard (`isOfficialCertification: false`): confirm stakeholders understand root Phase 1–6 metrics remain marked `ILLUSTRATIVE` until official government refreshes replace them.
- [ ] Acknowledge `CHAPTER7_9_INTEGRATION_STATUS.md`: confirm Option 2 acceptance (root remains Phase 1–6; `ch6`–`ch9` are co-located, verified, and not promoted into root).
- [ ] Decide whether to tighten `buildAllowedOrigins()` (`server.ts` line 570) before external government cutover.

## 5. Sign-Off Record

| Role | Name / Email | Decision (`APPROVED` / `HOLD`) | Date | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Project Owner | `chandrasekharuppu4438@gmail.com` | Pending | — | |
| Release / DevOps Reviewer | — | Pending | — | |
| Data Governance Reviewer | — | Pending | — | |
