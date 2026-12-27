# VIJAYAAP — Phase 5 Workspace Acceptance Matrix

**Navigation:** `src/App.tsx` (`NAV_ITEMS`, 12 lazy-loaded workspaces wrapped in `GisProvider` and `Suspense`)

| # | Workspace | Canonical IDs & GisContext | Provenance & Missing Data | Automated Verification | Browser DOM Status |
| :---: | :--- | :---: | :---: | :---: | :---: |
| 1 | Executive Power BI (`executive`) | Yes | Explicit badges + 680/679 note | PASS (`executiveIntelligence.test.ts`) | NOT TESTED |
| 2 | District Comparator (`compare`) | Yes (1–5 districts) | 13-dist livestock separated | PASS (`districtComparator.test.ts`) | NOT TESTED |
| 3 | GIS & Spatial Map (`gis`) | Yes | Illustrative polygons labeled | PASS (`gisVisualization.test.ts`, `gisApi.test.ts`) | NOT TESTED |
| 4 | Livestock & Crosswalk (`livestock`) | Yes | 26-dist disagg `MISSING` | PASS (`dairyValueChain.test.ts`) | NOT TESTED |
| 5 | 2047 Digital Twin (`digital-twin`) | Yes | Targets vs assumptions separated | PASS (`digitalTwin2047.test.ts`, `vision2047Engine.test.ts`) | NOT TESTED |
| 6 | Investment & Monte Carlo (`investment`) | Yes | Announced vs illustrative separated | PASS (`investmentPolicyGovernance.test.ts`) | NOT TESTED |
| 7 | Capital Optimizer (`capital-optimizer`) | Yes | Auth POST + Zod bounds | PASS (`budgetOptimizer.test.ts`, `phase4SecurityRemediation.test.ts`) | NOT TESTED |
| 8 | Shock Stress Lab (`stress-lab`) | Yes | Auth POST + scenario labels | PASS (`stressTestEngine.test.ts`, `phase4SecurityRemediation.test.ts`) | NOT TESTED |
| 9 | ML Lab, SHAP & Risk (`ml-risk`) | Yes | `n=26` & rolling CV disclosed | PASS (`ml.test.ts`, `mlGovernance.test.ts`) | NOT TESTED |
| 10 | Policy & AI Research (`policy-ai`) | Yes | Server Gemini + RAG citations | PASS (`ragAgent.test.ts`, `api.test.ts`) | NOT TESTED |
| 11 | Policy ROI & Corridors (`policy-roi`) | Yes | Counterfactual baseline disclosed | PASS (`policyIncentiveEngine.test.ts`) | NOT TESTED |
| 12 | BI, Exports & Batch (`bi-exports`) | Yes | Safe CSV/HTML + bounded batch | PASS (`biEnterprise.test.ts`, `cabinetDossier.test.ts`) | NOT TESTED |
