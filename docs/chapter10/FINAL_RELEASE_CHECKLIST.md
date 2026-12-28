# VIJAYAAP v10.0.0 — Final Release Checklist

- **Current Release Status:** **`v10.0.0 — RELEASE CANDIDATE`**
- **Release Gate Policy:** **Do NOT deploy, push, merge, or tag until every required item below is signed off by the project owner.**

---

## 1. Container Verification (Complete)

- [x] Surgical parity restored against `10a57a619d4bdafff719088b253c733c58821983` with **53** API routes (`52` original + `POST /api/v1/water/irrigation`).
- [x] All 4 missing security controls restored (`3mb` ingest parser, `/api/v1/gis` rate limiter, auth + ML limiter on all 10 sim routes + `water/irrigation`, `MAX_SSE_SUBSCRIBERS = 50`).
- [x] All 6 approved fixes verified (strict HTTPS-only prod CORS, `health`/`ready` fields, `process.once` shutdown, JSON `404` for `/api/*`, authenticated `offline_hybrid_rag` SSE fallback, `vijayaap-powerbi-connector.m`).
- [x] Surgical patch verified with `git apply --check` and `git apply` (non-Git and temp Git repo); exact SHA-256 parity across `server.ts`, `tests/api.test.ts`, and `EnterpriseBiExportModule.tsx`.
- [x] `bun run lint`: exit `0`.
- [x] `rm -rf ch7/dist && bun run test`: **`54 / 54` files, `280 / 280` tests passed, `0` failed, `0` skipped** (`64.60 s`).
- [x] Builds passed: `dist/` (`3,321.2 KB`), `ch7/dist/` (`1,756.0 KB`), `ch9/dist/` (`3,795.3 KB`).
- [x] `bun audit`: `0` vulnerabilities across `607` packages.
- [x] Bundle secret scan clean (only public Firebase web client config present).
- [x] `npx eslint firestore.rules`: exit `0` (0 errors, 0 warnings).
- [x] Local prod checks passed: `22 / 22` HTTP probes, `5×` concurrent `offline_hybrid_rag` (`185.8 ms`), RBAC `403`/`401`, body limits `413`/`400`, SSE cap `50`/`429`, `SIGTERM` clean exit (`67.6 ms`).
- [x] All 33 prior Chapter 10 reports + `FINAL_SURGICAL_REMEDIATION_REPORT.md` + `vijayaap-v10-surgical.patch` + 5 new reports preserved under `/docs/chapter10/`.

---

## 2. Windows Git Checkout Synchronization (Pending Owner)

- [ ] Confirm checkout `C:\Users\CHINNU\Documents\chiinu\OneDrive\Desktop\VIJAYA\VIJAYAAP-ANTIGRAVITY` is on branch `phase-6/corrective-implementation` at baseline `10a57a619d4bdafff719088b253c733c58821983`.
- [ ] Verify SHA-256 of `docs\chapter10\vijayaap-v10-surgical.patch` matches `3785b388d7bf4ede82f819884e5eb9cebf673c9f018ea028019693b65e3644e5`.
- [ ] Run `git apply --check` and `git apply`, then copy the 13 additive files from `WINDOWS_CHECKOUT_SYNC_REPORT.md` (excluding `node_modules`, `dist`, `ch7/dist`, `ch9/dist`, `.env*`).
- [ ] Re-run `bun install --frozen-lockfile`, `bun run lint`, `bun run test`, `bun run build`, `bun audit`, `git status -sb`, `git diff --stat`, and `git diff --check`.
- [ ] Review final diff. **Stop before commit, push, merge, or tag.**

---

## 3. Render Docker Deployment Readiness (Pending Owner Approval)

- [ ] Deploy using `Dockerfile` (`CMD ["npx", "tsx", "server.ts"]`, non-root `USER node`) — **do NOT use `node server.ts` on Node 22**.
- [ ] Configure runtime environment variables: `NODE_ENV=production`, `PORT=3000`, `APP_URL=https://vijayaap.onrender.com`, optional `CORS_ALLOWED_ORIGINS`, `AI_TIMEOUT_MS=45000`, and server-side `GEMINI_API_KEY`.
- [ ] Confirm health check points to `/api/v1/ready` and returns JSON with `product`, `ragIndexReady`, and `geminiConfigured` (boolean only).
- [ ] Confirm updated staging rejects `Origin: http://localhost:3000`, returns JSON `404` on unknown `/api/*`, returns `401` on `POST /api/v1/water/irrigation` when unauthenticated, and serves `vijayaap-powerbi-connector.m`.

---

## 4. Live Owner Acceptance & QA Sign-Off (Pending Owner)

- [ ] **Firebase Auth:** Verify Google Sign-In/Sign-Out as admin owner (`chandrasekharuppu4438@gmail.com`) and as a non-admin account.
- [ ] **Firestore RBAC:** Confirm deployed rules parity on project `protean-cairn-24flp` / named DB `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c` and test admin vs analyst/viewer permissions.
- [ ] **Live Gemini Soak Test:** Complete 5 authenticated requests with a real server-side `GEMINI_API_KEY`; verify grounded outputs and clean timeout/error handling.
- [ ] **Browser QA (5 Viewports):** Complete `BROWSER_QA_REPORT.md` checks across `1920×1080`, `1440×900`, `1024×768`, `768×1024`, and `390×844` with zero console/network errors.
- [ ] **Data Quality Acknowledgment:** Confirm stakeholders understand the root scorecard is `60.6 / 100` (`ILLUSTRATIVE`, not official government certification) until official datasets are ingested.
- [ ] **Optional Post-Release Polish:** Review `MaxListenersExceededWarning` on `AsyncJobManager` under 50 concurrent SSE streams.

---

## 5. Final Sign-Off Gate

- [ ] Owner explicitly approves status change from **`v10.0.0 — RELEASE CANDIDATE`** to staging/production release.
- [ ] Owner explicitly authorizes any `git commit`, `git push`, `git merge`, `git tag`, or cloud deployment action.
