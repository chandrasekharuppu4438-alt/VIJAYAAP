# AP Economic Intelligence AI — Complete Master Documentation

**AI-Assisted District-Wise Economic Development Analysis, Geospatial Intelligence, Executive BI, Trained ML/XAI, Hybrid RAG, Quantitative Optimization, and Investment Scenario Modelling Platform for Andhra Pradesh.**

- **Repository:** `chandrasekharuppu4438-alt/VIJAYAAP`
- **Release Classification:** **B. READY FOR CLIENT HANDOVER WITH DOCUMENTED LIMITATIONS**
- **Verification Snapshot (2026-12-27):** `tsc --noEmit` (**0 errors**) · `vitest run --coverage` (**20 test files, 103/103 tests passed**, **94.96% Stmts / 95.29% Lines** on tested modules) · `vite build` (**1.99s**) · GitHub Actions CI **PASS**

---

## Table of Contents

1. [Phased Architecture (Phases 1–6 · Zero PostgreSQL)](#1-phased-architecture-phases-16--zero-postgresql)
2. [Technology Stack & System Architecture](#2-technology-stack--system-architecture)
3. [All 12 Interactive Workspaces & Specialized Panels](#3-all-12-interactive-workspaces--specialized-panels)
4. [Complete 50-Chapter Reconciled Status Matrix](#4-complete-50-chapter-reconciled-status-matrix)
5. [Dataset Inventory, Data Quality & 13-to-26 Crosswalk Audit](#5-dataset-inventory-data-quality--13-to-26-crosswalk-audit)
6. [ML, Financial, Simulation & Hybrid RAG Verification](#6-ml-financial-simulation--hybrid-rag-verification)
7. [GIS & Power BI Implementation Audit](#7-gis--power-bi-implementation-audit)
8. [Backend REST & SSE API Reference (29 Endpoints)](#8-backend-rest--sse-api-reference-29-endpoints)
9. [Security, Firebase Auth & RBAC](#9-security-firebase-auth--rbac)
10. [Getting Started, Testing & Docker Deployment](#10-getting-started-testing--docker-deployment)
11. [User Manual Summary](#11-user-manual-summary)
12. [Known Limitations & Top 10 Next Actions](#12-known-limitations--top-10-next-actions)

---

## 1. Phased Architecture (Phases 1–6 · Zero PostgreSQL)

| Phase | Milestone | Implemented Capabilities |
| :---: | :--- | :--- |
| **Phase 1** | Repository Audit & Readiness | Codebase audit, mathematical review, data quality report, and roadmap (`docs/audit/`, `audit/`) |
| **Phase 2** | Security, Math Fixes & CI | `helmet`, CORS allowlist, `express-rate-limit`, Zod validation, Digital Twin PCI continuity fix, Unlevered FCFF/DSCR separation, lazy-loaded code splitting, Vitest + Supertest CI |
| **Phase 3** | Firebase Cloud Layer & Leaflet GIS | Firebase Firestore + Google Auth RBAC (`Admin` / `Analyst`), hardened `firestore.rules`, SHA-256 provenance console, Admin verified district overrides, interactive Leaflet `EPSG:4326` GIS with Haversine geodesic buffers |
| **Phase 4** | Trained ML, SHAP, ETS & Spatial GCN | Pure-TypeScript leak-free ML suite (`src/ml/`): Stratified K-Fold Random Forest & Softmax GBDT, exact Jacobi covariance PCA + K-Means++, 48-permutation Game-Theoretic SHAP, Liu-Ting-Zhou Isolation Forest, Holt Damped-Trend ETS walk-forward backtesting, and 2-layer Spatial GCN vs Non-Spatial MLP |
| **Phase 5** | Hybrid RAG, Agentic Tools & SSE | Zero-SQL Hybrid BM25 + Local TF-IDF Dense Semantic RRF corpus index (`src/ai/ragEngine.ts`), **15** Zod-validated deterministic analytical tools (`src/ai/agentTools.ts`), stateless (`store: false`) multi-turn Gemini Interactions API SSE orchestrator (`src/ai/orchestrator.ts`), and post-generation policy ID + numeric grounding audit |
| **Phase 6** | Real-Time Jobs, Power BI, PDF/XLSX & DevOps | Server-authoritative Async Compute Queue (`src/jobs/jobManager.ts`) + live `/api/v1/events/stream` SSE broadcast, zero-SQL Power BI Star Schema JSON/CSV/Power Query M feeds (`src/bi/semanticExport.ts`), formatted `PDFKit` briefs & 4-page cabinet dossiers, 5-sheet `ExcelJS` workbooks, Prometheus `/api/v1/metrics`, non-root multi-stage `Dockerfile`, `docker-compose.yml`, and Cloud Run / Firestore backup runbook |

---

## 2. Technology Stack & System Architecture

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                     React 19 + Vite 8 + Tailwind v4 SPA                   │
│  12 Lazy-Loaded Workspaces · CommandPalette · Light/Dark Mode · Leaflet   │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │ HTTPS / REST / SSE (/api/v1/*)
                                ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                 Node.js 22 + Express 4 Server (server.ts)                 │
│  helmet · CORS allowlist · express-rate-limit · Zod · 64kb JSON limit     │
│                                                                           │
│  ├── /api/v1/districts, /health, /metrics (Prometheus)                    │
│  ├── /api/v1/ml/*            → src/ml/ (RF, GBDT, PCA, KMeans++, ETS, GCN)│
│  ├── /api/v1/rag/*, /ai/*    → src/ai/ (Hybrid BM25+RRF, 15 Tools, SSE)   │
│  ├── /api/v1/bi/*, /export/* → src/bi/, PDFKit, ExcelJS                   │
│  ├── /api/v1/optimize/*, /stress-test, /policy/*, /vision2047/*, ...      │
│  └── /api/v1/jobs, /events/stream → src/jobs/jobManager.ts (SSE Queue)    │
└───────────────┬───────────────────────────────────┬───────────────────────┘
                │ Server-Side Only                  │ Client SDK + RBAC Rules
                ▼                                   ▼
   ┌─────────────────────────┐         ┌─────────────────────────────────┐
   │  Gemini Interactions    │         │  Firebase Auth + Firestore      │
   │  API (gemini-helium,    │         │  Admin / Analyst RBAC           │
   │  store: false)          │         │  firestore.rules (strict schema)│
   └─────────────────────────┘         └─────────────────────────────────┘
```

| Layer | Technologies Implemented |
| :--- | :--- |
| **Frontend** | React `19.0.1`, TypeScript, Vite `8.3.0`, Tailwind CSS v4 (Light & Dark Mode), Lazy-Loaded Workspaces, `CommandPalette` |
| **Visualisation & GIS** | Recharts `3.11.3`, Leaflet `1.9.4` `EPSG:4326` Interactive GeoJSON Map + Schematic Contiguity View |
| **Cloud Persistence & Auth** | Firebase Firestore + Firebase Authentication (Google Sign-In RBAC) with hardened `firestore.rules` (Zero PostgreSQL) |
| **Backend Server** | Node.js `22`, Express `4.21.2` (`server.ts`, 29 `/api/v1/*` endpoints), `helmet`, `cors`, `express-rate-limit`, `zod` |
| **ML, RAG & AI Engine** | Pure-TypeScript ML (`src/ml/`), Hybrid BM25 + Local TF-IDF Dense RRF RAG (`src/ai/ragEngine.ts`), 15 Deterministic Tools (`src/ai/agentTools.ts`), Server-side `@google/genai` Interactions API (`store: false`, streaming SSE) |
| **BI & Enterprise Exports** | `PDFKit` District Briefs & 4-page Cabinet Dossiers (`.pdf`), `ExcelJS` 5-sheet Workbooks (`.xlsx`), Power BI Star Schema REST/CSV feeds & Power Query `.m` template |
| **Testing & DevOps** | Vitest + Supertest (20 test files, 103 automated tests), GitHub Actions CI, Multi-stage `Dockerfile`, `docker-compose.yml`, Prometheus `/api/v1/metrics` |

---

## 3. All 12 Interactive Workspaces & Specialized Panels

### Intelligence Core
1. **Executive Power BI (`src/components/ExecutiveDashboard.tsx`)** — Macro region slicers (`North Andhra`, `Coastal Andhra`, `Rayalaseema`), Current vs Constant (2011–12) pricing, 6-slider DEI sensitivity, Power BI Semantic Layer (`DAX`, `Live Feeds`, `Schema`), Async Compute Queue, and 26-district sortable matrix with CSV and `.xlsx` export.
2. **District Comparator (`src/components/DistrictComparisonModule.tsx`)** — Head-to-head multi-district comparison studio across GDDP, PCI, sectoral shares, and DEI sub-indices.
3. **GIS & Spatial Map (`src/components/GisSpatialModule.tsx`)** — Interactive Leaflet `EPSG:4326` district choropleth & centroids, 9 real-coordinate AP hubs, WGS84 Haversine km buffers, `.geojson` upload override, Global Moran's I, and schematic contiguity toggle.
4. **Livestock & Crosswalk (`src/components/LivestockCrosswalkModule.tsx`)** — Historical 2007 vs 2019 Cattle & Buffalo census strictly preserving the original 13-district geography (non-disaggregation discipline), 12-year CAGR, density per km², and the 13-to-26 reorganisation crosswalk.

### Simulation & Finance
5. **2047 Digital Twin (`src/components/DigitalTwinModule.tsx`)** — What-If scenario levers, 2019–2047 GDDP/PCI trajectories with smooth PCI continuity and prediction intervals, Firestore cloud-synced scenarios, Holt Damped-Trend ETS backtest, plus **Swarna Andhra 2047** (`SwarnaAndhra2047Panel.tsx`), **Clean Energy Grid** (`CleanEnergyGridPanel.tsx`), and **Workforce Dividend** (`WorkforceDividendPanel.tsx`).
6. **Investment & Monte Carlo (`src/components/InvestmentMonteCarloModule.tsx`)** — 8-sector Investment Opportunity Score matrix, Unlevered FCFF DCF calculator (NPV, Project IRR, Payback, Operating Margin, after-tax DSCR), seeded 1,000-trial Monte Carlo NPV histogram, ±15% Tornado sensitivity, and **Dairy Value Chain** (`DairyValueChainPanel.tsx`).
7. **Capital Optimizer (`src/components/CapitalOptimizerModule.tsx`)** — Statewide capital allocation & Pareto frontier (`PortfolioFrontierPanel.tsx`), multi-objective budget optimizer (`src/utils/budgetOptimizer.ts`), and **Fiscal Sustainability** (`FiscalSustainabilityPanel.tsx`).
8. **Shock Stress Lab (`src/components/ShockStressLabModule.tsx`)** — Macro-shock & spatial resilience stress testing (`src/utils/stressTestEngine.ts`) and **Logistics Network** (`LogisticsNetworkPanel.tsx`).

### Governance & AI
9. **ML Lab, SHAP & Risk (`src/components/MlXaiRiskModule.tsx`)** — Stratified K-Fold Random Forest & Softmax GBDT with Confusion Matrix, Exact Jacobi PCA + K-Means++ Silhouette/Davies-Bouldin, 48-Permutation Game-Theoretic SHAP waterfall, Liu-Ting-Zhou Isolation Forest + 2-Layer Spatial GCN vs Non-Spatial MLP benchmark, and Firestore Risk Reviews.
10. **Policy & AI Research (`src/components/PolicyAiResearchModule.tsx`)** — Live SSE multi-turn streaming research assistant with Stop/Cancel control, deterministic tool traces, clickable RAG excerpts, citation/numeric grounding audit badge, Hybrid RAG Corpus Search, Automated Report Studio, SHA-256 dataset uploads, and Admin verified district overrides.
11. **Policy ROI & Corridors (`src/components/PolicyIncentiveLabModule.tsx`)** — Policy incentive ROI modelling & industrial corridor simulation (`src/utils/policyIncentiveEngine.ts`).
12. **BI, Exports & Batch (`src/components/EnterpriseBiExportModule.tsx`)** — Enterprise BI semantic feeds, PDF/XLSX export controls, Cabinet Dossier generator, and live server-authoritative compute batch console.

---

## 4. Complete 50-Chapter Reconciled Status Matrix

| Ch. | Chapter Scope | Verified Status | Primary Evidence |
| :---: | :--- | :--- | :--- |
| 1 | Project Objectives & Scope | `Implemented and verified` | `README.md`, `src/App.tsx` |
| 2 | Literature Review & Research Gaps | `Implemented but not verified` | `src/components/PolicyAiResearchModule.tsx` |
| 3 | AP Economic Profile (26 Districts) | `Simulated or illustrative` | `src/data/apDistricts.ts`, `tests/dataIntegrity.test.ts` |
| 4 | Problem Statement & Research Questions | `Implemented but not verified` | `src/App.tsx`, `src/components/PolicyAiResearchModule.tsx` |
| 5 | Research Methodology & Architecture | `Implemented and verified` | `server.ts`, `src/ml/`, `src/ai/` |
| 6 | Official Data Sources & Acquisition | `Blocked by data availability` | `DATA_SOURCE_REGISTRY` (`ILLUSTRATIVE_BASELINE`/`PENDING_INGESTION`) |
| 7 | District Economic Indicators Catalogue | `Simulated or illustrative` | `src/types/economic.ts`, `src/data/apDistricts.ts` |
| 8 | Agricultural, Industrial & Infra Datasets | `Blocked by data availability` | `src/data/apDistricts.ts`, `AP_INFRASTRUCTURE_NODES` |
| 9 | Historical Livestock Census (2007 vs 2019) | `Blocked by data availability` | `HISTORICAL_LIVESTOCK_13`, `LivestockCrosswalkModule.tsx` |
| 10 | 13-to-26 District Crosswalk | `Blocked by data availability` | `DISTRICT_CROSSWALK` (`680` vs `679` mandals; `Pending Gazette Verification`) |
| 11 | Data Preprocessing & QA | `Implemented and verified` | `src/utils/datasetImporter.ts`, `tests/datasetImporter.test.ts` |
| 12 | Exploratory Data Analysis | `Implemented and verified` | `src/utils/analytics.ts`, `tests/analytics.test.ts` |
| 13 | Feature Engineering | `Implemented and verified` | `src/ml/mlCore.ts`, `src/utils/analytics.ts` |
| 14 | Composite DEI Index | `Implemented and verified` | `src/utils/analytics.ts`, `tests/analytics.test.ts` |
| 15 | Star Schema & Semantic Layer | `Simulated or illustrative` | `src/bi/semanticExport.ts` (zero-SQL in-memory Star Schema) |
| 16 | District Economic Performance | `Implemented and verified` | `ExecutiveDashboard.tsx`, `/api/v1/districts` |
| 17 | Sectoral Structure & HHI Diversification | `Implemented and verified` | `src/utils/analytics.ts`, `ExecutiveDashboard.tsx` |
| 18 | Supervised ML Classification (RF, GBDT) | `Implemented and verified` | `src/ml/classificationShap.ts`, `tests/ml.test.ts` (`N=26` caveat) |
| 19 | Unsupervised Clustering (PCA, K-Means++) | `Implemented and verified` | `src/ml/pcaKmeans.ts`, `tests/ml.test.ts` |
| 20 | Ensemble & Hyperparameter Tuning | `Implemented and verified` | `src/ml/mlCore.ts`, `/api/v1/ml/pipeline` |
| 21 | Time-Series Forecasting (Holt ETS) | `Simulated or illustrative` | `src/ml/anomalyGnnForecast.ts` (back-casted short series) |
| 22 | Deep Learning / MLP Baseline | `Implemented and verified` | `trainTwoLayerGraphNet` (`A=I` MLP) in `anomalyGnnForecast.ts` |
| 23 | Spatial Graph Neural Networks (GCN) | `Implemented and verified` | `runSpatialGnnBenchmark` in `anomalyGnnForecast.ts`, `tests/ml.test.ts` |
| 24 | Explainable AI (48-Perm SHAP) | `Implemented and verified` | `src/ml/classificationShap.ts`, `tests/ml.test.ts` |
| 25 | Anomaly & Early Warning (Isolation Forest) | `Implemented and verified` | `runIsolationForest` in `anomalyGnnForecast.ts`, `MlXaiRiskModule.tsx` |
| 26 | Investment Opportunity Intelligence (IOS) | `Implemented and verified` | `src/utils/analytics.ts`, `InvestmentMonteCarloModule.tsx` |
| 27 | Financial Feasibility (FCFF, NPV, IRR, DSCR) | `Implemented and verified` | `computeFinancialFeasibility`, `tests/analytics.test.ts` |
| 28 | Multi-Horizon Scenarios (2034 & 2047) | `Implemented and verified` | `simulateDistrictDigitalTwin`, `vision2047Engine.ts` |
| 29 | Monte Carlo & Sensitivity Tornado | `Implemented and verified` | `runMonteCarloSimulation`, `tests/analytics.test.ts` |
| 30 | Interactive Digital Twin & Sector Engines | `Implemented and verified` | 10 domain engines in `src/utils/` + `tests/` |
| 31 | Policy Knowledge Base & Incentive ROI | `Partially implemented` | `AP_POLICIES` (no G.O. PDFs/URLs), `policyIncentiveEngine.ts` |
| 32 | Hybrid RAG & Vector Search | `Implemented and verified` | `src/ai/ragEngine.ts` (BM25 + local TF-IDF dense RRF), `tests/ragAgent.test.ts` |
| 33 | Agentic Tool Orchestration | `Implemented and verified` | `src/ai/agentTools.ts` (15 tools), `src/ai/orchestrator.ts` |
| 34 | Multilingual Research Assistant (SSE) | `Partially implemented` | `/api/v1/ai/chat/stream` (requires `GEMINI_API_KEY` live) |
| 35 | Hallucination Control & Grounding Audit | `Implemented and verified` | `verifyResponseCitationsAndNumbers` in `src/ai/orchestrator.ts` |
| 36 | Automated ETL & Data Ingestion | `Not implemented` | Manual SHA-256 `datasetImporter.ts` exists; no automated external scrapers |
| 37 | Enterprise Architecture & Containers | `Implemented and verified` | `server.ts`, `Dockerfile`, `docker-compose.yml` |
| 38 | React 19 + TypeScript Frontend | `Implemented but not verified` | 12 lazy-loaded workspaces; `vite build` passes; no DOM/E2E tests |
| 39 | Express 4 Backend API (29 Endpoints) | `Implemented and verified` | `server.ts`, `tests/api.test.ts` |
| 40 | Firebase Auth, Firestore & RBAC | `Implemented and verified` | `firestore.rules`, `tests/firestore.rules.test.ts`, `FirebaseContext.tsx` |
| 41 | Leaflet `EPSG:4326` GIS & Haversine Buffers | `Simulated or illustrative` | `GisSpatialModule.tsx`, `tests/gisGeo.test.ts` (synthetic 8-vertex rings) |
| 42 | Real-Time Async Jobs & SSE Streaming | `Implemented and verified` | `src/jobs/jobManager.ts`, `/api/v1/events/stream`, `tests/phase6ExportJobs.test.ts` |
| 43 | Power BI Semantic Feeds & M Template | `Partially implemented` | `src/bi/semanticExport.ts`, `/api/v1/bi/*` (no `.pbix` file / DirectQuery) |
| 44 | DAX Semantic Layer | `Simulated or illustrative` | `src/bi/semanticExport.ts` (`daxMeasures` templates) |
| 45 | Executive Dashboards & Exports | `Implemented and verified` | `PDFKit`, `ExcelJS`, `ExecutiveDashboard.tsx`, `tests/phase6ExportJobs.test.ts` |
| 46 | Automated Reporting & Cabinet Dossier | `Implemented and verified` | `/api/v1/ai/report`, `/api/v1/export/cabinet-dossier.pdf`, `tests/cabinetDossier.test.ts` |
| 47 | Automated Testing & Validation | `Implemented and verified` | 20 test files, 103 tests (`vitest run --coverage`) |
| 48 | Responsible AI, Provenance & Governance | `Implemented and verified` | Grounding audit, SHA-256 provenance, Admin overrides |
| 49 | CI/CD, Docker & Prometheus Monitoring | `Implemented and verified` | `.github/workflows/ci.yml`, `Dockerfile`, `/api/v1/metrics` |
| 50 | Research Outcomes & Limitations | `Implemented and verified` | `docs/FINAL_CLIENT_SUBMISSION/*`, `audit/*` |

---

## 5. Dataset Inventory, Data Quality & 13-to-26 Crosswalk Audit

- **Provenance Registry (`DATA_SOURCE_REGISTRY`, `src/data/apSupplemental.ts`):** `DS-001`, `DS-004`, `DS-005` are marked `ILLUSTRATIVE_BASELINE`; `DS-002`, `DS-003`, `DS-006`, `DS-007`, `DS-008` are marked `PENDING_INGESTION`. No raw official files, URLs, or SHA-256 checksums exist in the repo.
- **26-District Economic Baselines (`src/data/apDistricts.ts`):**
  - Aggregates: `populationLakhs` = `497.99` (~2011 Census scale paired with 2024–25 GDDP), `areaSqKm` = `162,964` km², `mandals` = `680` (vs `679` official), `gddpCurrentCr` = `1,682,420` Cr, `gddpConstantCr` = `1,080,280` Cr, `nddpCurrentCr` = `1,514,175` Cr.
  - **PCI Identity Mismatch:** **25 of 26 districts** diverge >1% between `perCapitaIncomeRs` and `(nddpCurrentCr * 100) / populationLakhs` (only `srikakulam` matches at `180,100`).
  - **Uniform Ratios & Back-Casting:** `nddpCurrentCr / gddpCurrentCr` is flat `0.8999–0.9001`; `gddpConstantCr / gddpCurrentCr` is flat `0.6413–0.6433`; 2019–2024 values are algebraically back-casted via `buildHistory()`.
- **Historical Livestock (`HISTORICAL_LIVESTOCK_13`, `src/data/apSupplemental.ts`):** Strictly preserves the 13 original pre-2022 districts without disaggregation (`15,600,500` in 2007 → `14,072,700` in 2019; density `97.38` → `87.84` head/km²; CAGR `-0.86%`). However, 2019 totals (`14.07M`) diverge from official 20th Livestock Census AP totals (~`10.82M`).
- **13-to-26 Crosswalk (`DISTRICT_CROSSWALK`):** 13 rows summing to `680` mandals (`+1` above official `679`), all marked `'Pending Gazette Verification'`.

---

## 6. ML, Financial, Simulation & Hybrid RAG Verification

- **Genuine Pure-TS ML (`src/ml/`):**
  - `RandomForestClassifier` (36 trees) & `GradientBoostedClassifier` (24 rounds Softmax GBDT) with 4-fold stratified CV and fold-scoped `fitStandardScaler` (`classificationShap.ts`).
  - Cyclic Jacobi covariance PCA + `D^2`-weighted K-Means++ (12 restarts, Silhouette & Davies-Bouldin for `k=3..6`) (`pcaKmeans.ts`).
  - Liu-Ting-Zhou Isolation Forest (64 trees, threshold `0.56`), Holt Damped-Trend ETS walk-forward backtesting vs naive drift MAPE, and 2-Layer Kipf-Welling Spatial GCN vs `A=I` Non-Spatial MLP (`anomalyGnnForecast.ts`).
  - 48-permutation Game-Theoretic SHAP (`classificationShap.ts`) with additive efficiency correction (on in-sample `explainerModel`).
  - *Caveat:* `N = 26` districts limits out-of-sample predictive generalization.
- **Financial & Simulation (`src/utils/analytics.ts` + 10 domain engines):**
  - Unlevered FCFF discounted at WACC (debt-invariant NPV/IRR), separate after-tax CFADS/DSCR, fractional payback, seeded `Mulberry32` + Box-Muller Monte Carlo with shared inflation shock, ±15% Tornado sensitivity, and continuous 2026–2047 PCI projections.
- **Hybrid RAG & Agentic AI (`src/ai/`):**
  - `ragEngine.ts`: BM25 (`k1=1.5`, `b=0.75`) + **local** TF-IDF unigram/char-3-gram cosine similarity fused via RRF (`rrfK=40`).
  - `agentTools.ts`: **15** Zod-validated deterministic tools.
  - `orchestrator.ts`: Stateless (`store: false`) Gemini Interactions API SSE orchestrator with post-generation policy ID + numeric grounding audit.

---

## 7. GIS & Power BI Implementation Audit

- **GIS (`src/components/GisSpatialModule.tsx`, `src/data/apGeoJson.ts`):** Leaflet `EPSG:4326` map with 9 real-coordinate AP hubs, true WGS84 Haversine kilometer buffers, Global Moran's I, 26-node/53-edge contiguity graph, and runtime `.geojson` upload override. Built-in district boundaries use synthetic 8-vertex rings (`buildFacetedRing()`), not Survey of India polygons.
- **Power BI (`src/bi/semanticExport.ts`):** Zero-SQL 5-table Star Schema JSON/CSV feeds, SHA-256 checksum, copyable DAX measures, downloadable Power Query `.m` script, PDFKit briefs/dossiers, and 5-sheet ExcelJS workbooks. No `.pbix` template file or live DirectQuery SQL warehouse exists.

---

## 8. Backend REST & SSE API Reference (29 Endpoints)

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/v1/health` | `GET` | Service health check, district count, and UTC timestamp |
| `/api/v1/districts` | `GET` | Computed 26-district analytical profiles |
| `/api/v1/ml/pipeline` | `GET` | Full Phase 4 trained ML pipeline (`?k=3..6&folds=3..5&seed=1..99999`) |
| `/api/v1/ml/forecast/:districtId` | `GET` | Holt Damped-Trend ETS walk-forward forecast (`?horizon=3..10`) |
| `/api/v1/rag/search` | `GET` | Hybrid BM25 + Local TF-IDF Dense RRF search (`?q=...&sourceType=...&topK=1..10`) |
| `/api/v1/ai/chat/stream` | `POST` | Stateless multi-turn agentic SSE stream with 15 deterministic tools & grounding audit |
| `/api/v1/ai/research` | `POST` | Single-turn grounded Gemini synthesis with strict policy citations |
| `/api/v1/ai/report` | `POST` | Structured Markdown executive report generator (strict 4-type allowlist) |
| `/api/v1/bi/semantic-model` | `GET` | Complete 5-table Power BI Star Schema JSON + DAX + SHA-256 checksum |
| `/api/v1/bi/tables/:tableName` | `GET` | Allowlisted Power BI table feed (`?format=json\|csv`, CSV formula-safe) |
| `/api/v1/bi/powerbi-template.m` | `GET` | Downloadable Power BI Desktop Power Query (M) + DAX script |
| `/api/v1/export/brief.pdf` | `GET` | Formatted `PDFKit` District Executive Brief (`?districtId=...`) with SHA-256 header |
| `/api/v1/export/cabinet-dossier.pdf` | `POST` | Formatted `PDFKit` 4-page multi-section Cabinet Dossier PDF export |
| `/api/v1/export/workbook.xlsx` | `GET` | Styled 5-sheet `ExcelJS` Workbook (`?region=All\|North Andhra\|Coastal Andhra\|Rayalaseema`) |
| `/api/v1/optimize/budget` | `POST` | Statewide capital budget optimization |
| `/api/v1/stress-test` | `POST` | Macro-shock & spatial resilience stress test simulation |
| `/api/v1/policy/incentive-roi` | `POST` | Policy incentive ROI & industrial corridor calculation |
| `/api/v1/vision2047/statewide` | `POST` | Swarna Andhra 2047 statewide trajectory simulation |
| `/api/v1/portfolio/optimize` | `POST` | Pareto frontier portfolio optimization |
| `/api/v1/logistics/optimize` | `POST` | Logistics network & corridor optimization |
| `/api/v1/dairy/simulate` | `POST` | Dairy value chain simulation |
| `/api/v1/fiscal/sustainability` | `POST` | State/district fiscal sustainability simulation |
| `/api/v1/energy/grid-transition` | `POST` | Clean energy grid transition simulation |
| `/api/v1/workforce/dividend` | `POST` | Workforce & demographic dividend simulation |
| `/api/v1/jobs` | `GET`, `POST` | List or submit server-authoritative async compute jobs (`monte-carlo-batch`, `ml-retrain`, `bi-refresh`) |
| `/api/v1/jobs/:jobId` | `GET` | Retrieve status, progress, and structured result for a specific compute job |
| `/api/v1/events/stream` | `GET` | Live Server-Sent Events stream broadcasting server-authoritative job snapshots & updates |
| `/api/v1/metrics` | `GET` | Prometheus text exposition (`text/plain; version=0.0.4`) process, HTTP, SSE & job metrics |

---

## 9. Security, Firebase Auth & RBAC

- **Express Hardening (`server.ts`):** `helmet` (CSP/frameguard disabled for Vite/iframe compatibility), CORS origin allowlist (`localhost:3000`, `127.0.0.1:3000`, `APP_URL`, `CORS_ALLOWED_ORIGINS`), `express-rate-limit` (15-min windows: 120 general, 15 AI, 30 ML/export/jobs), `zod` schema validation, `64kb` JSON body limit, server-only `GEMINI_API_KEY`, `<user_question>` prompt-injection delimiters, and sanitized error responses.
- **Firebase Auth & Firestore (`firestore.rules`, `FirebaseContext.tsx`, `firestoreService.ts`):** Google Sign-In with `email_verified == true`, `Admin` and `Analyst` RBAC, default-deny root rule, immutable ownership/timestamps, and strict `hasAll`/`hasOnly`/`diff().affectedKeys()` validation across `/userProfiles`, `/admins`, `/scenarios`, `/riskReviews`, `/datasetUploads`, and `/districtOverrides`.
- *Note:* Express `/api/v1/*` routes do not yet enforce Firebase Admin `verifyIdToken` middleware.

---

## 10. Getting Started, Testing & Docker Deployment

### Prerequisites & Environment
- **Node.js 22+** and **npm**
- Copy `.env.example` to `.env`:
```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

### Local Commands
```bash
npm install              # Install dependencies
npm run dev              # Start Express + Vite dev server on port 3000
npm run lint             # TypeScript strict check (tsc --noEmit)
npm test                 # Run all 20 suites / 103 tests (Vitest + Supertest)
npm run test:coverage    # Run tests with V8 coverage (94.96% stmts / 95.29% lines)
npm run build            # Build production bundle into dist/
```

### Docker & CI/CD
```bash
cp .env.example .env     # Ensure .env exists before compose
docker compose up --build -d
```
- **GitHub Actions (`.github/workflows/ci.yml`):** Runs `npm install`, `npm run lint`, `npm test`, and `npm run build` on every push/PR to `main`.
- **Operations Runbook:** See `docs/operations/PRODUCTION_RUNBOOK.md` and `docs/FINAL_CLIENT_SUBMISSION/FINAL_DEPLOYMENT_GUIDE.md`.

---

## 11. User Manual Summary

1. **Sign In:** Click **Sign In with Google** in the top bar (`Analyst` saves cloud scenarios/risk reviews/SHA-256 dataset manifests; `Admin` can publish verified district overrides).
2. **Navigate:** Use the 3-group sidebar or **Command Palette** to switch among all 12 workspaces, toggle Light/Dark mode, and filter by macro region or price basis.
3. **Export:** Download CSVs, 5-sheet `.xlsx` workbooks, `.pdf` District Briefs & 4-page Cabinet Dossiers, or Power BI `.m` templates directly from the Executive, Policy, and BI workspaces.

---

## 12. Known Limitations & Top 10 Next Actions

### Key Limitations
- Bundled 26-district economic data (`apDistricts.ts`), 13-district livestock counts (`HISTORICAL_LIVESTOCK_13`), 680-mandal crosswalk (`DISTRICT_CROSSWALK`), and 8-vertex GeoJSON polygons (`apGeoJson.ts`) are illustrative/unverified baselines pending official AP DES, DAHD, AP Gazette (679 mandals), and Survey of India files.
- `N = 26` districts constrains ML out-of-sample generalization.
- Interactive browser DOM/E2E tests across the 12 React workspaces are not yet automated.
- `AsyncJobManager` state is in-memory and resets on server restart.

### Top 10 Priority Actions
1. Add Firebase Admin SDK `verifyIdToken` middleware to Express `/api/v1/ai/*` and `POST /api/v1/jobs`.
2. Reconcile 2024–25 projected district populations so `PCI = (NDDP * 100) / Population` holds for all 26 districts.
3. Replace synthetic `apGeoJson.ts` octagons with Survey of India `EPSG:4326` polygons.
4. Reconcile `680` → `679` mandals with AP Gazette G.O. citations.
5. Ingest official 18th (2007) & 20th (2019) DAHD Livestock Census tables.
6. Replace uniform `0.90` NDDP/GDDP, `0.642` deflator, and `buildHistory()` back-casting with official AP DES panel data.
7. Persist `AsyncJobManager` state to Firestore or Redis/PostgreSQL.
8. Add external neural embeddings + vector store (`pgvector`/Qdrant) for official G.O. PDFs.
9. Ship a pre-wired Power BI `.pbix` template.
10. Add Playwright E2E smoke tests covering all 12 workspaces in Light & Dark modes.

---

## Documentation Index
- **Final Client Submission Pack:** `docs/FINAL_CLIENT_SUBMISSION/` (`FINAL_PROJECT_REPORT.md`, `FINAL_SYSTEM_ARCHITECTURE.md`, `FINAL_FEATURE_MATRIX.md`, `FINAL_DATA_QUALITY_REPORT.md`, `FINAL_MODEL_EVALUATION_REPORT.md`, `FINAL_TEST_REPORT.md`, `FINAL_SECURITY_REPORT.md`, `FINAL_DEPLOYMENT_GUIDE.md`, `USER_MANUAL.md`, `KNOWN_LIMITATIONS.md`)
- **Phase 0 Audit Pack:** `audit/` (`PROJECT_ARCHITECTURE_AUDIT.md`, `EXISTING_WORKSPACE_AUDIT.md`, `MASTER_50_CHAPTER_TRACEABILITY_MATRIX.md`, `DATASET_INVENTORY_AND_QUALITY_AUDIT.md`, `AI_ML_MODEL_AUDIT.md`, `GIS_IMPLEMENTATION_AUDIT.md`)
