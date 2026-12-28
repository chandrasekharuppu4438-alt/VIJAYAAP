# VIJAYAAP — Administrator Operations Runbook

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Audience:** Platform Administrators & Cloud Operations Staff  
**Firebase Project:** `protean-cairn-24flp` · **Firestore Database:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`

---

## 1. Daily & Weekly Operational Checks

| Frequency | Check | Action / Target |
| :--- | :--- | :--- |
| **Daily** | Check `GET /api/v1/ready` | Must return `200 OK` with `ready: true`, `districtsCount: 26`, `ragIndexReady: true`, `firebaseConfigPresent: true`. |
| **Daily** | Confirm automated Firestore backup succeeded | Verify latest timestamped export exists for database `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`. |
| **Weekly** | Inspect `GET /api/v1/metrics` | Confirm `ap_econ_http_errors_5xx_total` `< 1%` of `ap_econ_http_requests_total` and `ap_econ_memory_rss_bytes` `< 750 MB`. |
| **Weekly** | Review `/datasetUploads` queue | Approve verified official submissions (`verified_official`) or reject invalid uploads with clear audit notes. |
| **Monthly** | Run `npm run lint && npm test && npm run build && bun audit` | Verify `0` TS errors, `22/22` suites (`114/114` tests) passing, and `0` dependency vulnerabilities. |
| **Quarterly** | Rotate `GEMINI_API_KEY`, audit `/admins`, run staging Firestore restore drill | Document completion in internal change log. |

---

## 2. Standard Administrative Procedures

### 2.1 Granting or Revoking Administrator Access
- **Grant:** Add document `/admins/{uid}` with exact fields `{ uid, grantedBy, createdAt: serverTimestamp() }` and update `/userProfiles/{uid}.role` to `'admin'`.
- **Revoke:** Delete `/admins/{uid}` and set `/userProfiles/{uid}.role` back to `'analyst'` or `'researcher'`.
- **Rule Integrity:** Never bypass `isAdmin()` or `isVerified()` in `firestore.rules`.

### 2.2 Publishing Verified Official District Overrides
1. Obtain official AP DES or Finance release and compute file SHA-256 checksum.
2. Record provenance manifest in `/datasetUploads/{uploadId}` with `validationStatus: "verified_official"`.
3. Write validated fields to `/districtOverrides/{districtId}` (`nddpCurrentCr <= gddpCurrentCr`, valid sector shares `0–100%`, `sourceRef`, `referenceYear`, `isPublished: true`).
4. Confirm published metrics appear immediately for signed-in users without breaking 26-district rank continuity.

### 2.3 Rotating `GEMINI_API_KEY` (Zero-Downtime)
1. Add new secret version to Google Secret Manager (`vijayaap-gemini-api-key`).
2. Update Cloud Run revision to reference the new secret version (`:latest` or pinned version).
3. Verify `GET /api/v1/ready` shows `geminiConfigured: true` and run a test query in **Policy & AI Research**.
4. Disable/destroy the superseded API key version in Google AI Studio / Cloud Console.

### 2.4 Updating Authorized Domains & CORS
- When adding a custom domain (e.g. `https://vijayaap.ap.gov.in`):
  1. Add hostname to **Firebase Console (`protean-cairn-24flp`) → Authentication → Settings → Authorized Domains**.
  2. Set `APP_URL=https://vijayaap.ap.gov.in` (and any secondary staging origins in `CORS_ALLOWED_ORIGINS`) on Cloud Run.
  3. Redeploy revision and verify browser API calls and Google Sign-In succeed without CORS or `auth/unauthorized-domain` errors.
