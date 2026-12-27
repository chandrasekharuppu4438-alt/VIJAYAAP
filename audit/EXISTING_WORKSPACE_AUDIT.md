# Existing Workspace Audit — AP Economic Intelligence AI

**Total Workspaces in `src/App.tsx` (`NAV_ITEMS`):** 12 (grouped into 3 categories).

1. **Executive Power BI (`ExecutiveDashboard.tsx`)** — Macro region slicers, Current vs Constant pricing, 6-slider DEI sensitivity, Power BI DAX/feeds, Async Compute Queue, 26-district sortable table with CSV/XLSX export.
2. **District Comparator (`DistrictComparisonModule.tsx`)** — Multi-district head-to-head comparison across GDDP, PCI, sectoral shares, and DEI sub-indices.
3. **GIS & Spatial Map (`GisSpatialModule.tsx`)** — Leaflet `EPSG:4326` choropleth (synthetic 8-vertex polygons), 9 real-coordinate AP hubs, WGS84 Haversine km buffers, `.geojson` upload override, Global Moran's I, schematic contiguity toggle, `LogisticsNetworkPanel`.
4. **Livestock & Crosswalk (`LivestockCrosswalkModule.tsx`)** — 13-district 2007 vs 2019 Cattle & Buffalo census (illustrative baseline), 12-yr CAGR, density, 13-to-26 crosswalk (`Pending Gazette Verification`, 680 vs 679 mandals), `DairyValueChainPanel`.
5. **2047 Digital Twin (`DigitalTwinModule.tsx`)** — 2019–2047 GDDP/PCI scenario projections, Holt Damped-Trend ETS backtest, Firestore `scenarios`, `SwarnaAndhra2047Panel`, `CleanEnergyGridPanel`, `WorkforceDividendPanel`.
6. **Investment & Monte Carlo (`InvestmentMonteCarloModule.tsx`)** — 8-sector IOS matrix, Unlevered FCFF DCF (NPV/IRR/Payback/DSCR), seeded 1,000-trial Monte Carlo, ±15% Tornado sensitivity, `DairyValueChainPanel`.
7. **Capital Optimizer (`CapitalOptimizerModule.tsx`)** — Statewide capital budget optimizer (`budgetOptimizer.ts`), `PortfolioFrontierPanel`, `FiscalSustainabilityPanel`.
8. **Shock Stress Lab (`ShockStressLabModule.tsx`)** — Macro-shock & spatial contagion stress testing (`stressTestEngine.ts`), `LogisticsNetworkPanel`.
9. **ML Lab, SHAP & Risk (`MlXaiRiskModule.tsx`)** — Stratified K-Fold RF & Softmax GBDT, Jacobi PCA + K-Means++, 48-permutation SHAP, Isolation Forest, Spatial GCN vs MLP benchmark, Firestore `riskReviews`.
10. **Policy & AI Research (`PolicyAiResearchModule.tsx`)** — 6 AP policies, live SSE streaming research assistant (15 deterministic tools + Hybrid RAG + grounding audit), 4-type report studio, SHA-256 dataset uploads, Admin overrides.
11. **Policy ROI & Corridors (`PolicyIncentiveLabModule.tsx`)** — Policy incentive ROI & industrial corridor simulation (`policyIncentiveEngine.ts`).
12. **BI, Exports & Batch (`EnterpriseBiExportModule.tsx`)** — Semantic feeds, Power Query M, PDF/XLSX/Cabinet Dossier exports, live async job batch console.

*Note: All 12 modules compile cleanly (`tsc --noEmit` + `vite build`), while interactive browser DOM/E2E tests are not present in `tests/`.*
