# VIJAYAAP — Complete Feature & Workspace Inventory

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Coverage:** 12 Primary Workspaces · 8 Domain Sub-Studios (Phases 12–19) · 16 AI Analytical Tools

---

## 1. Twelve Primary Workspaces

| # | Workspace | Component | Verified Capabilities | Status |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Executive Power BI** | `ExecutiveDashboard.tsx` | Region slicer (All/North/Coastal/Rayalaseema), Time Horizon (`2024–25 Baseline`, `5-Yr Trend`, `2034 Projected`), Current vs Constant (2011–12) pricing, 6-slider DEI sensitivity controls, Primary + Domain KPIs (Infrastructure, Human Capital, Diversification, Fiscal/Risk), inline Data Provenance & External Dependencies panel, Power BI DAX/Live Feeds/Schema tabs, Async Compute SSE Queue, sortable 26-district matrix, CSV/XLSX/PDF exports. | **IMPLEMENTED AND VERIFIED** |
| 2 | **District Comparator** | `DistrictComparisonModule.tsx` | Head-to-head 2–4 district benchmarking (DEI radar, sectoral GVA, growth, corridor tags) + segmented **Water, Irrigation & Crops** studio (`WaterIrrigationPanel.tsx`, Phase 19) with closed-loop Top 4 Basin Gainers handoff. | **IMPLEMENTED AND VERIFIED** |
| 3 | **GIS & Spatial Map** | `GisSpatialModule.tsx` | Interactive Leaflet `EPSG:4326` choropleth & centroids, 9 real-coordinate AP ports/airports/SEZs, WGS84 Haversine km buffers, runtime GeoJSON upload override, Global Moran's I, schematic contiguity toggle + segmented **Freight Logistics Network** studio (`LogisticsNetworkPanel.tsx`, Phase 14). | **IMPLEMENTED AND VERIFIED** *(Official SOI/APSAC polygons **BLOCKED BY EXTERNAL DATA**)* |
| 4 | **Livestock & Crosswalk** | `LivestockCrosswalkModule.tsx` | Historical 2007 vs 2019 Cattle & Buffalo census strictly preserving original 13-district geography, 12-yr CAGR, density/km², 13-to-26 April 2022 reorganisation crosswalk + segmented **Dairy Value-Chain & Mandal-Weighted Reallocation** studio (`DairyValueChainPanel.tsx`, Phase 15). | **IMPLEMENTED AND VERIFIED** *(Official 26-district disaggregation **BLOCKED BY EXTERNAL DATA**)* |
| 5 | **2047 Digital Twin** | `DigitalTwinModule.tsx` | What-If scenario levers, 2019–2047 GDDP/PCI trajectories with smooth continuity and empirical fan charts, Firestore cloud-synced scenarios, Holt Damped-Trend ETS backtesting + segmented **Swarna Andhra @ 2047** mission simulator (`SwarnaAndhra2047Panel.tsx`, Phase 12). | **IMPLEMENTED AND VERIFIED** |
| 6 | **Investment & Monte Carlo** | `InvestmentMonteCarloModule.tsx` | 8-sector Investment Opportunity matrix, Unlevered FCFF DCF calculator (NPV, IRR, Payback, Operating Margin, after-tax DSCR), seeded 1,000-trial Monte Carlo NPV histogram, ±15% Tornado chart + segmented **Multi-District Portfolio Frontier (Markowitz/CVaR-95%)** studio (`PortfolioFrontierPanel.tsx`, Phase 13). | **IMPLEMENTED AND VERIFIED** |
| 7 | **Capital Optimizer** | `CapitalOptimizerModule.tsx` | Statewide KKT optimal budget allocation across 26 districts (Pareto frontier, equity weight λ, Gini compression, locked allocations, BCR, job estimates) + segmented **State Fiscal Buoyancy & FRBM Debt Sustainability (2025–2035)** simulator (`FiscalSustainabilityPanel.tsx`, Phase 16). | **IMPLEMENTED AND VERIFIED** *(District fiscal actuals **BLOCKED BY EXTERNAL DATA**)* |
| 8 | **Shock Stress Lab** | `ShockStressLabModule.tsx` | Spatial Leontief-Contagion macro-shock simulator (Bay cyclone, Rayalaseema drought, freight shock, inflation, custom), 2-hop spillover & fiscal relief sizing + segmented **Clean Energy Grid, Pumped-Hydro & Green Hydrogen Optimizer** (`CleanEnergyGridPanel.tsx`, Phase 17) with Energy-Shock Shield handoff. | **IMPLEMENTED AND VERIFIED** |
| 9 | **ML Lab, SHAP & Risk** | `MlXaiRiskModule.tsx` | Pure-TS leak-free ML suite: Stratified K-Fold Random Forest & Softmax GBDT (confusion matrix, accuracy, macro-F1), Exact Jacobi PCA + K-Means++ (Silhouette/Davies-Bouldin), 48-permutation Game-Theoretic SHAP waterfall, Liu-Ting-Zhou Isolation Forest, 2-Layer Spatial GCN vs MLP benchmark, integrated Firestore Risk Reviews. | **IMPLEMENTED AND VERIFIED** |
| 10 | **Policy & AI Research** | `PolicyAiResearchModule.tsx` | Multi-turn streaming SSE AI Research Assistant with 16 deterministic tools, clickable Hybrid RAG sources, citation & numeric grounding audit, bilingual English/Telugu-English option, graceful offline RAG fallback, Automated Report Studio, SHA-256 dataset provenance uploads, Admin verified district overrides. | **IMPLEMENTED AND VERIFIED** *(Live Gemini requires `GEMINI_API_KEY`)* |
| 11 | **Policy ROI & Corridors** | `PolicyIncentiveLabModule.tsx` | AP Industrial/IT/Food/Clean Energy/Maritime policy incentive net-fiscal ROI & corridor site benchmarking + segmented **Human Capital, Skill-Demand Matching & Industrial Workforce Dividend** studio (`WorkforceDividendPanel.tsx`, Phase 18) with closed-loop site handoff. | **IMPLEMENTED AND VERIFIED** |
| 12 | **BI, Exports & Batch** | `EnterpriseBiExportModule.tsx` | Custom District PDF Brief builder, 4-page Statewide Cabinet Dossier PDF builder, 5-sheet ExcelJS Workbook exporter, live Power BI Star Schema explorer + `.m` connector, server-authoritative SSE Batch Compute Queue, and SHA-256 Official DES CSV Dataset Importer. | **IMPLEMENTED AND VERIFIED** |

---

## 2. Cross-Cutting Platform Capabilities

- **Global Command Palette (`⌘K` / `Ctrl+K`):** Instant jump across all 12 workspaces, all 26 districts, PDF/Excel exports, link sharing, and Boardroom Presentation Mode.
- **Boardroom Presentation Mode:** Hides navigation chrome for executive screen projection (`Esc` to exit).
- **16 Deterministic AI Agent Tools (`src/ai/agentTools.ts`):** `query_district_analytics`, `compute_gis_catchment`, `run_investment_dcf`, `run_ml_and_forecast_diagnostic`, `search_knowledge_base`, `optimize_state_capital_budget`, `run_macro_shock_stress_test`, `evaluate_policy_incentive_roi`, `simulate_swarna_andhra_2047`, `optimize_investment_portfolio`, `optimize_freight_logistics`, `simulate_dairy_value_chain`, `simulate_state_fiscal_frbm`, `simulate_clean_energy_grid`, `simulate_workforce_skill_dividend`, `simulate_water_irrigation_basin`.
