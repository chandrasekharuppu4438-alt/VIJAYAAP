# Phase 4 — Workstream A: Application Architecture Audit

**Repository:** `https://github.com/chandrasekharuppu4438-alt/VIJAYAAP`  
**Branch:** `phase-3/gis-intelligence` (base Phase 2 commit `7e352ffd04fcedef3f0f97a61a2aa030eb86d44e`; `main` untouched)  
**Audit Scope:** Read-only inspection of frontend, backend, API routes, auth, Firestore, Gemini AI, ML engines, GIS engines, ingestion, exports, CI/CD, and tests.

---

## 1. Architecture Audit

### Frontend (`src/`)
- **Stack:** React 19, TypeScript 7 (`tsc --noEmit`), Vite 8.4.6, Tailwind CSS 4, Recharts 3, Leaflet 1.9.4.
- **Entry & Routing:** `src/App.tsx` lazy-loads all 12 workspaces via `React.lazy` + `Suspense`, manages `selectedDistrictId` (URL-synced via `?module=...&district=...`), global `DeiWeights`, dark/light theme, `CommandPalette`, and `useDataQualityScorecard()`.
- **Auth Context:** `src/contexts/FirebaseContext.tsx` wraps Firebase Auth (Google Sign-In) and Firestore user profiles (`users/{uid}`, `admins/{uid}`).
- **API Client:** `src/lib/authFetch.ts` attaches Firebase ID tokens (`Authorization: Bearer <token>`); `src/services/gisApi.ts` provides typed GIS API calls with `AbortSignal`.

### Backend (`server.ts`, ~2,101 lines)
- **Stack:** Node.js 22, Express 4, Helmet 9, CORS, `express-rate-limit` 8, Zod 4, Firebase Admin SDK (token verification), `@google/genai` (server-side `GEMINI_API_KEY`).
- **Route Groups:**
  - Core & Data Quality: `/api/v1/health`, `/api/v1/districts`, `/api/v1/data-quality/scorecard`, `/api/v1/data-quality/ingest` (Admin-only).
  - GIS Intelligence (Phase 3): 13 routes under `/api/v1/gis/*` (`overview`, `layers`, `layers/:id`, `administrative-units`, `sources`, `quality/overview`, `quality/layers/:id`, `quality/history` public; `validate-geometry`, `spatial-statistics`, `accessibility` authenticated; `ingest`, `quality/assess` Admin-only).
  - ML & RAG: `/api/v1/ml/pipeline`, `/api/v1/ml/forecast/:districtId`, `/api/v1/rag/search`.
  - AI (Auth-protected via `app.use('/api/v1/ai', requireFirebaseAuth)`): `/api/v1/ai/chat/stream`, `/api/v1/ai/research`, `/api/v1/ai/report`.
  - BI & Exports: `/api/v1/bi/semantic-model`, `/api/v1/bi/tables/:tableName`, `/api/v1/bi/powerbi-template.m`, `/api/v1/export/brief.pdf`, `/api/v1/export/cabinet-dossier.pdf`, `/api/v1/export/workbook.xlsx` (exports auth-protected).
  - Simulation & Optimization POST routes: `/api/v1/optimize/budget`, `/api/v1/stress-test`, `/api/v1/policy/incentive-roi`, `/api/v1/vision2047/statewide`, `/api/v1/portfolio/optimize`, `/api/v1/logistics/optimize`, `/api/v1/dairy/simulate`, `/api/v1/fiscal/sustainability`, `/api/v1/energy/grid-transition`, `/api/v1/workforce/dividend`.
  - Async Jobs & Observability: `/api/v1/jobs`, `/api/v1/jobs/:jobId`, `/api/v1/events/stream`, `/api/v1/metrics` (Prometheus).

### Persistence & Rules
- `firestore.rules` (359 lines): Default-deny fallback, verified-email checks (`email_verified == true`), strict field allowlists (`hasOnly`) on `users`, `admins`, `scenarios`, `risk_reviews`, and `dataset_manifests`.

---

## 2. Existing Functionality Inventory

- **12 Workspaces:** All 12 modules exist and build cleanly into separate lazy chunks.
- **ML Engines (`src/ml/`):** `mlCore.ts`, `pcaKmeans.ts`, `classificationShap.ts`, `anomalyGnnForecast.ts`, `index.ts` (Random Forest, Gradient Boosting, PCA, K-Means++, Isolation Forest, Holt Damped-Trend ETS, Game-Theoretic SHAP, Spatial GCN vs MLP benchmark).
- **GIS Engines (`src/gis/`):** Geometry/CRS validation, 26-district/679-mandal hierarchy, 17-layer registry, Global Moran's I, LISA, Getis-Ord Gi*, Haversine/network accessibility, source registry, ZIP-safe ingestion, 7-dimension quality scoring, thematic mapping, and `SpatialIntelligenceService`.
- **Economic & Simulation Engines (`src/utils/`):** `analytics.ts`, `budgetOptimizer.ts`, `stressTestEngine.ts`, `policyIncentiveEngine.ts`, `vision2047Engine.ts`, `portfolioOptimizer.ts`, `logisticsNetworkEngine.ts`, `dairyValueChainEngine.ts`, `fiscalSustainabilityEngine.ts`, `cleanEnergyGridEngine.ts`, `workforceDividendEngine.ts`.
- **Automated Tests:** 34 test files, 181/181 tests passing (`vitest run`).

---

## 3. Security Risk Inventory

| ID | Severity | Finding | Evidence |
| :--- | :---: | :--- | :--- |
| SEC-01 | Medium | 10 simulation/optimization `POST` routes lack `requireFirebaseAuth` (only `generalApiLimiter` + Zod). | `server.ts` lines 1753–1933 |
| SEC-02 | Medium | Global `express.json({ limit: '64kb' })` conflicts with 2 MB `MAX_INGEST_BYTES` / `MAX_GIS_INGEST_BYTES` on ingestion routes, causing `413` for payloads > 64 KB. | `server.ts` line 777 vs `gisIngestionPipeline.ts` |
| SEC-03 | Low | `firestore.rules` `isAdmin()` includes a hardcoded owner email (`chandrasekharuppu4438@gmail.com`) alongside `admins/{uid}` lookup; acceptable for single-owner bootstrap, but should be documented for client handover. | `firestore.rules` line 23 |
| SEC-04 | Info | `npm audit` offline/sandbox check could not reach registry; dependency audit must be run online before release. | Sandbox network restriction |
| SEC-05 | Info | No browser E2E runner (Playwright/Cypress) installed; automated tests cover API/unit/component logic via Vitest + Supertest only. | `package.json` |

---

## 4. Data Consistency Findings

1. **26-District Polygons:** Built-in rings in `src/data/apGeoJson.ts` are `ILLUSTRATIVE` 8-vertex approximations (Survey of India ABDB requires interactive portal login).
2. **679-Mandal Polygons:** `MISSING` (`APSAC` requires departmental portal access). Baseline `apDistricts.ts` sums to **680** mandals vs **679** official AP Gazette mandals.
3. **Livestock 2019 Census:** Published for **13 predecessor districts** only (`HISTORICAL_LIVESTOCK_13`, 14.07M vs 10.82M DAHD state total discrepancy); correctly kept `null` at 26-district resolution.
4. **25/26 District PCI Mismatch:** 2011 Census population scale paired with 2024–25 NDDP baseline causes 25/26 PCI mismatches (`dataQualityEngine.ts`).
5. **Duplicate Metric Helpers:** `GisSpatialModule.tsx` still calls legacy `computeMoransI` from `analytics.ts` in its SVG sidebar alongside Stage 5 `computeGlobalMoransI`; `DistrictComparisonModule.tsx` has a local `findNearestHub` alongside `AccessibilityEngine`.

---

## 5. Workspace Integration Matrix (12 Workspaces)

| # | Workspace | Component | Spatial Service Status |
| :---: | :--- | :--- | :--- |
| 1 | Executive Power BI | `ExecutiveDashboard.tsx` | Partially integrated (`useDistrictSpatialContext` + `SpatialContextStrip`) |
| 2 | District Comparator | `DistrictComparisonModule.tsx` | Partially integrated (`useDistrictSpatialContext` + `SpatialContextStrip`) |
| 3 | GIS & Spatial Map | `GisSpatialModule.tsx` | Fully integrated (Stages 3–10) |
| 4 | Livestock & Crosswalk | `LivestockCrosswalkModule.tsx` | Registry-mapped (preserves 13-district boundary integrity) |
| 5 | 2047 Digital Twin | `DigitalTwinModule.tsx` | Registry-mapped |
| 6 | Investment & Monte Carlo | `InvestmentMonteCarloModule.tsx` | Registry-mapped |
| 7 | Capital Optimizer | `CapitalOptimizerModule.tsx` | Registry-mapped |
| 8 | Shock Stress Lab | `ShockStressLabModule.tsx` | Registry-mapped |
| 9 | ML Lab, SHAP & Risk | `MlXaiRiskModule.tsx` | Registry-mapped |
| 10 | Policy & AI Research | `PolicyAiResearchModule.tsx` | Registry-mapped |
| 11 | Policy ROI & Corridors | `PolicyIncentiveLabModule.tsx` | Registry-mapped |
| 12 | BI, Exports & Batch | `EnterpriseBiExportModule.tsx` | Registry-mapped |

---

## 6. Technical Debt List

1. **Chunk Size Warning:** `charts-vendor` (~529 kB) and `firebase-vendor` (~582 kB) exceed Vite's 500 kB chunk warning threshold.
2. **Legacy vs Phase 3 Spatial Duplication:** `analytics.ts` (`computeMoransI`) and `DistrictComparisonModule.tsx` (`findNearestHub`) overlap with `src/gis/spatialStats.ts` and `src/gis/accessibilityEngine.ts`.
3. **JSON Body Limit Mismatch:** `server.ts` global `64kb` JSON limit blocks 2 MB ingestion payloads on `/api/v1/gis/ingest` and `/api/v1/data-quality/ingest`.
4. **Local Scorecard Recomputation:** `ExecutiveDashboard.tsx` calls `computeDataQualityScorecard()` locally instead of consuming the shared `useDataQualityScorecard()` hook from `App.tsx`.
5. **Browser E2E Coverage:** No Playwright/browser E2E suite yet for Workstream K.

---

## 7. Phase 4 Implementation Plan (Workstreams B–M)

- **Workstream B:** Define `UNIFIED_DATA_CONTRACT.md` & shared indicator/provenance metadata helpers (no duplicated calculations).
- **Workstreams C–E:** Align Executive Dashboard, District Comparator, and GIS Module to unified data contract and eliminate duplicate local helpers.
- **Workstreams F–I:** Audit and document ML metrics (`ML_MODEL_VALIDATION.md`), 2047 Digital Twin, Investment/Policy engines, and Power BI/export parity.
- **Workstream J:** Resolve `SEC-01` (auth policy on simulation routes) and `SEC-02` (route-specific 2 MB body parser for ingestion), produce `SECURITY_AUDIT.md`.
- **Workstreams K–M:** Add E2E browser/workflow tests (`END_TO_END_TEST_REPORT.md`), optimize bundle chunking (`PERFORMANCE_REPORT.md`), verify Docker/CI/env (`DEPLOYMENT_READINESS.md`), and finalize `CLIENT_TECHNICAL_DOCUMENTATION.md` + `README.md`.
