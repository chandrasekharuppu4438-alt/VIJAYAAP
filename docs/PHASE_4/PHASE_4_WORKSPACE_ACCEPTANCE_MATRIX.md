# VIJAYAAP — Phase 4 Workspace Acceptance Matrix (Workstream M)

**Navigation Source:** `src/App.tsx` (`NAV_ITEMS`, lazy-loaded modules wrapped in `GisProvider` and `Suspense`)  
**Legend:** **PASS (API/Engine)** = Verified via TypeScript compilation, Vite bundle, and automated Vitest suites; live interactive browser rendering remains **NOT TESTED**.

| # | Workspace (`NAV_ITEMS` ID) | Component | Shared Data & GIS Context | Provenance & Missing-Data Handling | Status |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | Executive Power BI (`executive`) | `ExecutiveDashboard.tsx` | Unified data service, `SpatialContextStrip`, `useDataQualityScorecard` | Explicit `OFFICIAL_VERIFIED`, `ESTIMATED`, `ILLUSTRATIVE`, `MISSING` badges; 680 vs 679 note | PASS (API/Engine) |
| 2 | District Comparator (`compare`) | `DistrictComparisonModule.tsx` | Canonical 26-district IDs, 1–5 district benchmark, `GisContext` | Separates 13-district 2019 livestock census from missing 26-district disaggregation | PASS (API/Engine) |
| 3 | GIS & Spatial Map (`gis`) | `GisSpatialModule.tsx` | `GisContext`, `SpatialIntelligenceService`, `/api/v1/gis/*` | Distinguishes illustrative polygons from missing official SOI/APSAC boundaries | PASS (API/Engine) |
| 4 | Livestock & Crosswalk (`livestock`) | `LivestockCrosswalkModule.tsx` | `HISTORICAL_LIVESTOCK_13`, `SpatialContextStrip` | Preserves 13-district census; avoids fabricated 26-district disaggregation | PASS (API/Engine) |
| 5 | 2047 Digital Twin (`digital-twin`) | `DigitalTwinModule.tsx` | `digitalTwin2047.ts`, `vision2047Engine.ts`, `SpatialContextStrip` | Distinguishes official targets vs scenario assumptions; deterministic + MC (150 iter) | PASS (API/Engine) |
| 6 | Investment & Monte Carlo (`investment`) | `InvestmentMonteCarloModule.tsx` | `investmentIntelligence.ts`, `SpatialContextStrip` | Separates announced/published proposals from illustrative opportunities | PASS (API/Engine) |
| 7 | Capital Optimizer (`capital-optimizer`) | `CapitalOptimizerModule.tsx` | `budgetOptimizer.ts`, `POST /api/v1/optimize/budget`, `SpatialContextStrip` | Authenticated POST route; Zod-validated budget & lock bounds | PASS (API/Engine) |
| 8 | Shock Stress Lab (`stress-lab`) | `ShockStressLabModule.tsx` | `stressTestEngine.ts`, `POST /api/v1/stress-test`, `SpatialContextStrip` | Authenticated POST route; explicit scenario shock assumptions | PASS (API/Engine) |
| 9 | ML Lab, SHAP & Risk (`ml-risk`) | `MlXaiRiskModule.tsx` | `modelRegistry.ts`, `rollingForecast.ts`, `SpatialContextStrip` | Rolling-origin CV, 26-district sample limitation disclosed, non-leakage enforced | PASS (API/Engine) |
| 10 | Policy & AI Research (`policy-ai`) | `PolicyAiResearchModule.tsx` | `ragAgent.ts`, Gemini server proxy, `SpatialContextStrip` | Server-side `GEMINI_API_KEY`, timeout + error sanitization, provenance-aware RAG | PASS (API/Engine) |
| 11 | Policy ROI & Corridors (`policy-roi`) | `PolicyIncentiveLabModule.tsx` | `policyIncentiveEngine.ts`, `POST /api/v1/policy/incentive-roi`, `SpatialContextStrip` | Authenticated POST route; counterfactual baseline disclosed | PASS (API/Engine) |
| 12 | BI, Exports & Batch (`bi-exports`) | `EnterpriseBiExportModule.tsx` | `biAnalyticsEngine.ts`, `/api/v1/bi/*`, `/api/v1/export/*`, `SpatialContextStrip` | Formula-injection safe CSV (`safeCsvCell`), escaped HTML, bounded batch (`MAX_BI_BATCH_ITEMS = 50`) | PASS (API/Engine) |
