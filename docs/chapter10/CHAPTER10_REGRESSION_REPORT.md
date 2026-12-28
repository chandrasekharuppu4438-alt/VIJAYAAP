# VIJAYAAP — Chapter 10 Regression Test Report

**Execution Date:** 2026-12-27  
**Node.js Runtime:** `v22.24.0` · **Test Runner:** `vitest v5.1.2`

---

## 1. Command Execution Summary

| Command | Exit Code | Actual Result |
| :--- | :---: | :--- |
| `npm run lint` (`tsc --noEmit`) | **`0`** | **PASS** — zero TypeScript errors |
| `npm run build` (`vite build`) | **`0`** | **PASS** — `2,702.7 KB` across 30 assets in `1.96 s` |
| `npx eslint firestore.rules` | **`0`** | **PASS** — zero rules security/lint errors |
| `bun audit` (`v1.4.5`) | **`0`** | **PASS** — `0` vulnerabilities across `607` packages (`191 ms`) |
| `npm test` (before Ch10 `server.ts` fixes) | `1` | `23 passed, 4 failed` suites (`152 passed, 5 failed` tests) — caught missing `/api/v1/ready`, missing `POST /api/v1/water/irrigation`, missing `health.product`, missing offline RAG fallback, changed `.m` filename, missing `ch7/dist/assets` |
| `npm test` (after Ch10 `server.ts` fixes) | `1` | **`26 passed, 1 failed` suites (`156 passed, 1 failed` tests)** — **ALL `23/23` root Phase 1–6 suites (`120/120` tests), `ch6` (`9/9`), `ch7` (`12/12`), and `ch9` (`6/6`) PASSED!** Sole failure: `ch8/tests/chapter8.validation.test.ts` checking unbuilt `ch7/dist/assets` |
| Playwright Browser E2E | N/A | **NOT RUN** — `playwright` / `playwright-core` / `@playwright/test` are not installed in `/app/applet/node_modules` |

---

## 2. Suite-by-Suite Breakdown (`27` Files, `157` Tests)

### Primary Phase 1–6 Application (`23` Suites — **`120 / 120` PASS**)
- `tests/analytics.test.ts` — `6/6` PASS
- `tests/api.test.ts` — `10/10` PASS (includes Firebase RS256 guard, production CSP, CORS, rate limit, timeout, sanitized errors)
- `tests/budgetOptimizer.test.ts` — `5/5` PASS
- `tests/cabinetDossier.test.ts` — `3/3` PASS
- `tests/cleanEnergyGrid.test.ts` — `5/5` PASS
- `tests/dairyValueChain.test.ts` — `5/5` PASS
- `tests/dataIntegrity.test.ts` — `5/5` PASS
- `tests/datasetImporter.test.ts` — `5/5` PASS
- `tests/firestore.rules.test.ts` — `4/4` PASS
- `tests/fiscalSustainability.test.ts` — `5/5` PASS
- `tests/gisGeo.test.ts` — `4/4` PASS
- `tests/logisticsNetwork.test.ts` — `5/5` PASS
- `tests/ml.test.ts` — `6/6` PASS (`794 ms` Spatial GCN vs. MLP CV benchmark)
- `tests/phase2DataIngestion.test.ts` — `4/4` PASS
- `tests/phase6ExportJobs.test.ts` — `5/5` PASS (restored `vijayaap-powerbi-connector.m`)
- `tests/policyIncentiveEngine.test.ts` — `5/5` PASS
- `tests/portfolioOptimizer.test.ts` — `5/5` PASS
- `tests/ragAgent.test.ts` — `8/8` PASS
- `tests/stressTestEngine.test.ts` — `5/5` PASS
- `tests/vijayaapDelivery.test.ts` — `6/6` PASS (restored `health.product`, `/api/v1/ready`, offline Hybrid RAG fallback)
- `tests/vision2047Engine.test.ts` — `5/5` PASS
- `tests/waterIrrigation.test.ts` — `5/5` PASS (restored `POST /api/v1/water/irrigation`)
- `tests/workforceDividend.test.ts` — `5/5` PASS

### Co-located Isolated Enhancement Suites (`4` Suites — `36 / 37` PASS)
- `ch6/tests/chapter6.test.ts` — `9/9` PASS
- `ch7/tests/chapter7.test.ts` — `12/12` PASS
- `ch9/tests/chapter9.unified.test.ts` — `6/6` PASS
- `ch8/tests/chapter8.validation.test.ts` — `8/9` PASS, **`1` FAIL** (`expect(fs.existsSync('ch7/dist/assets')).toBe(true)` because `ch7/dist/` is not pre-built in this snapshot)

---

## 3. Verification Note

Only tests actually executed in this Chapter 10 turn are marked PASS. Live browser responsiveness (`1920×1080`, `1440×900`, `1024×768`, `768×1024`, `390×844`), live Google Sign-In popup flows, and live Gemini quota soak tests were **not executed** and are explicitly flagged `NOT RUN` / `BLOCKED`.
