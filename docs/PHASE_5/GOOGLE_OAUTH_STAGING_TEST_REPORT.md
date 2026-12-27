# VIJAYAAP — Google OAuth Staging Test Report

**Branch:** `phase-3/gis-intelligence`  
**Status:** **BLOCKED (Cannot execute live Google OAuth in current environment)**

| Test Case | Status | Evidence / Reason |
| :--- | :---: | :--- |
| Firebase config (`projectId`, `authDomain`) | **PASS** | `protean-cairn-24flp` / `protean-cairn-24flp.firebaseapp.com` |
| Staging URL & `.env.staging` presence | **BLOCKED** | Neither `STAGING_URL` nor `.env.staging` exists locally |
| Live Google Sign-In consent flow | **BLOCKED** | Chrome DevTools `DevToolsActivePort` absent & no staging OAuth account in env |
| Live Firebase ID-token generation & refresh | **BLOCKED** | Requires live signed-in Firebase session |
| Authenticated reload & logout persistence | **BLOCKED** | Requires live signed-in Firebase session |
| Unauthenticated Sign-In UI & 12-workspace smoke | **PASS** | `tests/e2e/browserSmoke.pw.ts` (`1 passed`) |
