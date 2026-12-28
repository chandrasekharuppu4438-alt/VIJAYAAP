# VIJAYAAP v10.0.0 — Render Staging QA Report

- **Existing Render Service:** `https://vijayaap.onrender.com` (**untouched** — no deploy or config mutation executed)
- **Automated Browser QA (Playwright):** `NOT RUN` (`playwright` is not installed in `node_modules`)
- **Container Configuration Audited:** `Dockerfile` (verified on disk); `render.yaml` (`not present` in workspace root)
- **Gate Status:** `BLOCKED` (pending owner manual browser verification on staging)

---

## 1. Deployment Configuration Audit

| Item | Workspace Evidence | Readiness |
| :--- | :--- | :---: |
| Build & Runtime Strategy | Multi-stage `Dockerfile` (`node:22-alpine`, non-root `USER node`, `CMD ["npx", "tsx", "server.ts"]`) | `PASS` |
| Node Native Start Warning | `package.json` `"start": "node server.ts"` fails on Node `v22.24.0` (`ERR_MODULE_NOT_FOUND` in `src/ml/index.ts`); **must deploy via Docker** | `WARN` |
| Port Binding | `ENV PORT=3000`, `EXPOSE 3000`, `server.ts` binds `0.0.0.0:${PORT}` | `PASS` |
| Health Check Endpoint | `Dockerfile` line 35 checks `http://127.0.0.1:3000/api/v1/ready` (`200 OK`, JSON `ready: true`) | `PASS` |
| Blueprint File (`render.yaml`) | Not present in `/app/applet`; configure service settings directly in Render Dashboard | `INFO` |
| Production CORS Follow-Up | `buildAllowedOrigins()` (`server.ts` line 570) includes `localhost:3000` / `127.0.0.1:3000` even in production; tighten before strict government cutover | `WARN` |

### Required Render Environment Variables (Set in Render Dashboard — Never Commit Secrets)
- `NODE_ENV=production`
- `PORT=3000` (or let Render inject `PORT`; `server.ts` listens on `process.env.PORT`)
- `REQUIRE_API_AUTH=true`
- `AI_TIMEOUT_MS=45000`
- `APP_URL=https://vijayaap.onrender.com` (or custom production HTTPS domain)
- `CORS_ALLOWED_ORIGINS=https://vijayaap.onrender.com` (comma-separated if multiple)
- `GEMINI_API_KEY=<set server-side secret in Render Dashboard only>`

## 2. 12-Point Owner Manual Browser QA Checklist (Staging)

Because Playwright is not installed in this container, run this checklist manually in Chrome/Edge against `https://vijayaap.onrender.com` after deploying the validated commit:

- [ ] **1. Health & Readiness:** Open `/api/v1/health` and `/api/v1/ready`; both return HTTP `200` with `ready: true` and `districtsCount: 26`.
- [ ] **2. Unknown API Route:** Open `/api/v1/does-not-exist`; returns HTTP `404` JSON (not HTML).
- [ ] **3. Initial SPA Load:** Open `/` in an incognito window; confirm zero console errors, zero broken assets, and clean responsive layout.
- [ ] **4. Security Headers:** Verify in DevTools → Network that API responses include a Content Security Policy header and omit `x-powered-by`.
- [ ] **5. Firebase Sign-In Flow:** Sign in with an authorised account (`chandrasekharuppu4438@gmail.com` or test Analyst); confirm session persists on reload.
- [ ] **6. Unauthenticated Guard:** Verify unauthenticated `POST /api/v1/ai/research` returns HTTP `401`.
- [ ] **7. All 12 Workspaces:** Navigate across all 12 workspaces and confirm charts, district selectors (`26` districts), and maps render without blank states.
- [ ] **8. Illustrative Data Labelling:** Confirm district/economic views visibly indicate illustrative/non-certified baseline status (`60.6/100` scorecard).
- [ ] **9. Irrigation Basin Simulation:** Trigger a simulation via `POST /api/v1/water/irrigation` through the UI (or authorised client) and confirm valid JSON response.
- [ ] **10. Power BI Export:** Download the Power BI connector and verify filename is `vijayaap-powerbi-connector.m`.
- [ ] **11. Hybrid RAG / Gemini AI:** Run a live research query while signed in; confirm cited response returns within timeout (no API key visible in browser DevTools).
- [ ] **12. Mobile / Narrow Viewport & Sign-Out:** Verify layout usability at ~390px width, then sign out and confirm protected views require authentication again.

## 3. Rollback Trigger
If any item above returns a `5xx`, auth bypass, secret leak, or broken core workspace, revert Render to the prior healthy deployment immediately and record the defect before re-attempting promotion.
