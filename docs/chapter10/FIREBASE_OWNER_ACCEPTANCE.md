# VIJAYAAP v10.0.0 — Firebase Owner Acceptance

- **Firebase Project ID:** `protean-cairn-24flp`
- **Named Firestore Database ID:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`
- **Primary Admin Account:** `chandrasekharuppu4438@gmail.com`
- **Firestore Rules Lint (`npx eslint firestore.rules`):** `PASS` (`0` errors, `0` warnings)
- **Automated Rules Tests (`tests/firestore.rules.test.ts`):** `PASS` (`4 / 4`)
- **Gate G13 (Firebase Owner Live Validation):** **`BLOCKED`** *(interactive live sign-in & Firestore checks require owner session)*

---

## 1. Verified Static Configuration & Rule Posture

Read-only review of `firebase-applet-config.json` and `firestore.rules` confirms:

- **Default Deny:** `match /{document=**} { allow read, write: if false; }` locks all unmatched paths.
- **Verified Email Requirement:** `isVerified()` checks `request.auth.token.email_verified == true` before admin privileges or mutations are allowed.
- **Admin Privilege Boundary:** `isAdmin()` permits only verified `chandrasekharuppu4438@gmail.com` or UIDs explicitly listed in `/admins/{uid}` (immutable updates; create/delete restricted to admins).
- **Schema & Role Hardening:** Strict `hasAll` / `hasOnly` field checks, bounded strings/numbers, `createdAt`/`updatedAt == request.time`, and self-privilege-escalation prevention on `/userProfiles/{uid}` (owners create only `role == 'analyst'` and cannot change `role` on update).
- **Collections Covered:** `/userProfiles/{uid}`, `/admins/{uid}`, `/scenarios/{scenarioId}`, `/riskReviews/{reviewId}`, `/datasetUploads/{uploadId}`, and `/districtOverrides/{districtId}`.
- **Backend Verification:** `tests/api.test.ts` verified with mocked tokens that missing/invalid Bearer tokens return `401`, unverified email tokens return `403`, and valid tokens proceed (`200` / `202`).
- **Rule Quality Note:** Users should still review `firestore.rules` carefully and confirm live deployment parity in the Firebase Console before onboarding broad external teams.

## 2. Owner Interactive Acceptance Checklist (`BLOCKED` Until Executed)

Never paste tokens, passwords, or secrets into the repository or chat.

- [ ] **1. Authorised Domains:** In Firebase Console (`protean-cairn-24flp` → Authentication → Settings → Authorised domains), confirm `vijayaap.onrender.com` (and any custom HTTPS domain) is listed.
- [ ] **2. Rules Parity Check:** Confirm live rules on named DB `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c` match workspace `firestore.rules`.
- [ ] **3. Google Sign-In & Verified Email:** Sign in using Google with `chandrasekharuppu4438@gmail.com`; verify `email_verified` status succeeds cleanly.
- [ ] **4. Admin Account Permissions:** Confirm Admin can list/read/manage allowed records, publish `/districtOverrides/{districtId}`, and trigger admin-only ingestion endpoints.
- [ ] **5. Analyst Account Permissions:** Sign in with a separate non-admin verified test account; confirm allowed scenario/risk-review actions work while admin-only routes (`/api/v1/data-quality/ingest`, `/admins/*`, publishing overrides) are denied.
- [ ] **6. Token Attach, Refresh & Persistence:** Confirm browser requests attach `Authorization: Bearer <ID token>`, stay signed in across page reload, and refresh silently after expiry.
- [ ] **7. Sign-Out Enforcement:** Sign out and confirm protected API calls immediately return `401` and Firestore queries deny access.
- [ ] **8. Backup / Export Confirmation:** Verify scheduled or manual Firestore export procedure in Google Cloud Console before client cutover.
- [ ] **9. Quota Check:** Confirm daily free-tier read/write usage is healthy and note the database console URL if upgrading for production volume: `https://console.firebase.google.com/project/protean-cairn-24flp/firestore/databases/ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c/data`.

## 3. Sign-Off
| Test Executor | Date | Result (`PASS` / `BLOCKED` / `FAIL`) | Notes |
| :--- | :--- | :---: | :--- |
| `chandrasekharuppu4438@gmail.com` | — | `BLOCKED` | Pending owner execution |
