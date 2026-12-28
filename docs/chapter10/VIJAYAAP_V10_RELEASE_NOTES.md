# VIJAYAAP — v10.0.0 Release Notes (Chapter 10 Enterprise Release Engineering)

**Release Version:** `v10.0.0` — **Status: `v10.0.0 — RELEASE CANDIDATE`** *(engineering complete on available Phase 1–6 root codebase; external staging/auth/quota/deployment gates remain open)*  
**Date:** 2026-12-27

---

## Highlights & Improvements in Chapter 10

1. **Production Health & Readiness Fixed:** Added missing `GET /api/v1/ready` endpoint matching `Dockerfile` and `docker-compose.yml` healthchecks (`districtsLoaded`, `ragIndexReady`, `geminiConfigured` boolean — zero secret leakage).
2. **Zero-Downtime Container Lifecycle:** Added graceful `SIGTERM` / `SIGINT` shutdown (`httpServer.close()` with `10 s` cap) for Render and Google Cloud Run deployments.
3. **API & Contract Regressions Resolved (`server.ts`):**
   - Restored `POST /api/v1/water/irrigation` wired to existing `simulateWaterIrrigationBasin` engine with strict Zod validation.
   - Restored deterministic Hybrid RAG offline fallback on `POST /api/v1/ai/chat/stream` when `GEMINI_API_KEY` is missing.
   - Restored `product` branding field on `GET /api/v1/health` and `filename="vijayaap-powerbi-connector.m"` on `GET /api/v1/bi/powerbi-template.m`.
   - Added explicit JSON `404` handler for unknown `/api/*` paths before SPA fallback.
4. **Verified Security & Dependency Hygiene:**
   - Root `bun audit`: **`0` vulnerabilities across `607` packages**.
   - `npx eslint firestore.rules`: **`0` errors**.
   - `dist/assets/*.js` secret scan: **zero private secrets exposed** (only public Firebase web client config key present).
5. **15 Evidence-Based Release Documents (`docs/chapter10/`):** Full baseline audit, RC 9.0.0 scope boundary, API/data/AI/Firebase/security audits, Render & Cloud Run deployment guides, regression & performance reports, Git changelog, known limitations, release notes, and client handover report.

---

## Verification Snapshot

- `npm run lint` (`tsc --noEmit`): **PASS (exit `0`)**
- `npm run build` (`vite build`): **PASS (`1.96 s`, `2,702.7 KB`, 30 assets)**
- `npm test` (`vitest run`): **`23/23` root suites (`120/120` tests) PASS**; `26/27` total suites (`156/157` tests) PASS *(sole failure: `ch8` test expecting unbuilt `ch7/dist/assets`)*
- Live HTTP smoke & resource check: boot **`33.13 ms`**, shutdown **`0.87 ms`**, RSS **`268.7 MB`**, heap **`59.5 MB`**, all probed `/api/v1/*` routes healthy (`200 OK`; unknown route `404` JSON).

---

## Explicit Release Caveats

- This release candidate covers the **Phase 1–6 root application** (12 workspaces, `33` `/api/v1/*` handlers). The separate RC 9.0.0 unified shell is **not** promoted into root production.
- **Live Firebase Google Sign-In**, **live Gemini quota soak testing**, **Playwright browser QA**, **Render redeployment**, **Cloud Run provisioning**, and **Git push/tag** require explicit owner execution/approval.
