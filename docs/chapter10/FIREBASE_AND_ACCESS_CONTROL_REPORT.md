# VIJAYAAP — Chapter 10 Firebase & Access Control Report

**Firebase Project:** `protean-cairn-24flp`  
**Named Firestore Database:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`  
**Configuration Preserved:** `/firebase-applet-config.json`, `/firebase-blueprint.json`, `/firestore.rules` (all untouched)  
**Live Interactive Google Sign-In Status:** **`BLOCKED`** (requires owner interactive browser verification against authorized origin)

---

## 1. Client & Server Firebase Architecture Inspected

| Component | File | Verified Behavior |
| :--- | :--- | :--- |
| **Client SDK Initialization** | `src/lib/firebase.ts` | Loads `firebase-applet-config.json`, initializes named Firestore DB via `getFirestore(app, firebaseConfig.firestoreDatabaseId)`, configures `GoogleAuthProvider` (`prompt: 'select_account'`), runs startup `testConnection()` |
| **Token-Attaching Fetch Wrapper** | `src/lib/authFetch.ts` | Attaches `Authorization: Bearer <idToken>` automatically when signed in; retries once with `getIdToken(true)` forced refresh on HTTP `401` |
| **Backend Cryptographic Token Verification** | `server.ts:463–518` (`verifyFirebaseIdToken`) | Verifies RS256 JWT signature against Google's official X.509 certificates (`securetoken.googleapis.com`), caching per `Cache-Control max-age`; validates `alg === 'RS256'`, `kid`, `iss`, `aud`, `sub`, `exp`, `iat`, and `email_verified` |
| **Role Resolution** | `server.ts:414–429` (`resolveUserRole`) | Grants `Admin` to bootstrapped owner `chandrasekharuppu4438@gmail.com` or `FIREBASE_ADMIN_EMAILS` env list; defaults all other verified accounts to `Analyst` |
| **Production Fail-Closed Startup Guard** | `server.ts:686–688` | Throws `SECURITY_CONFIG_ERROR` and refuses to boot if `NODE_ENV === 'production'` and `REQUIRE_API_AUTH !== 'true'` |
| **Protected Route Gates** | `server.ts` | Enforces `requireFirebaseAuth` on `/api/v1/ai/*`, `/api/v1/export/*`, and `POST /api/v1/jobs`; enforces `requireFirebaseAuth` + `requireAdmin` on `POST /api/v1/data-quality/ingest` |

---

## 2. Firestore Security Rules Audit (`firestore.rules`, `360` Lines)

- **Default Safety Net:** Global `allow read, write: if false;` on `/{document=**}`.
- **Collections Protected:** `/userProfiles/{uid}`, `/admins/{uid}`, `/scenarios/{scenarioId}`, `/riskReviews/{reviewId}`, `/datasetUploads/{uploadId}`, `/districtOverrides/{districtId}`.
- **Key Protections Confirmed:**
  - Verified-email requirement (`request.auth.token.email_verified == true`) on all mutations and admin checks.
  - Strict field allowlists (`hasAll` + `hasOnly`) and server-timestamp enforcement (`request.time`).
  - Anti-privilege-escalation on `/userProfiles/{uid}` (self-registration locked to `role == 'analyst'`; owner updates cannot alter `role`).
  - Immutable `/admins/{uid}` records (`allow update: if false;`), admin-only creation/deletion.
  - SHA-256 format validation (`^[a-f0-9]{64}$`) and immutable checksum on `/datasetUploads/{uploadId}`.
  - Terminal-status lock (`resolved`) on `/riskReviews/{reviewId}` for non-admin owners.
- **Static Rules Linting:** `npx eslint firestore.rules` → **exit `0` (`0` errors, `0` warnings)**.
- **Automated Rules Test Suite:** `tests/firestore.rules.test.ts` → **`4 / 4` PASS**.

---

## 3. Live Interactive Authentication Checklist (Owner Action Required)

Because automated container tests cannot complete interactive Google OAuth popups, the following checks are **`BLOCKED`** pending owner staging validation (no mock login sessions are counted as live Firebase acceptance):

1. Open authorized staging URL (Render or Cloud Run) and confirm domain is allowlisted under Firebase Console → Authentication → Settings → Authorized Domains.
2. Execute Google Sign-In popup (`signInWithPopup`) with both an `Admin` account and a standard `Analyst` account.
3. Confirm ID token issuance, `authFetch` Bearer header attachment, session persistence across page reload, token refresh after expiry, and logout.
4. Confirm `Analyst` receives `403` on `POST /api/v1/data-quality/ingest` and cannot approve `/datasetUploads` or edit `/districtOverrides` in Firestore.
5. Confirm `Admin` can access governed writes and confirm unauthenticated callers receive `401` on `/api/v1/ai/*`, `/api/v1/export/*`, and `POST /api/v1/jobs`.
6. Review and harden `firestore.rules` before broad public release.
