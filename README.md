# AP Economic Intelligence AI — Master Project Documentation

**AI-Assisted District-Wise Economic Development Analysis, Geospatial Intelligence, Executive BI, Trained ML/XAI, Hybrid RAG, Quantitative Optimization, and Investment Scenario Modelling Platform for Andhra Pradesh.**

- **Repository:** `chandrasekharuppu4438-alt/VIJAYAAP`
- **Development / Preview Status:** Functional locally and in preview (`npm run dev` / `NODE_ENV=production` local server tested; Firebase Google Sign-In works in configured browser origins).
- **Public Production Deployment Status:** **Not yet completed.** No public production URL exists or is claimed.
- **Client Handover Readiness:** **B. READY FOR CLIENT HANDOVER WITH DOCUMENTED LIMITATIONS** (not ready for unattended public production until Express Firebase ID token verification, official government datasets, and automated browser E2E tests are completed).
- **Verified Build & Test Snapshot (2026-12-27):** `tsc --noEmit` (**0 errors**) · `vitest run` (**20 test files, 106/106 tests passed**) · `vite build` (**1.08s**) · GitHub Actions CI **PASS**.

---

## Table of Contents

1. [Phased Architecture (Phases 1–6 · Zero PostgreSQL)](#1-phased-architecture-phases-16--zero-postgresql)
2. [Technology Stack & System Architecture](#2-technology-stack--system-architecture)
3. [All 12 Interactive Workspaces & Specialized Panels](#3-all-12-interactive-workspaces--specialized-panels)
4. [Original 50-Chapter Blueprint Cross-Reference Matrix](#4-original-50-chapter-blueprint-cross-reference-matrix)
5. [Data & GIS Disclosures](#5-data--gis-disclosures)
6. [ML, Forecasting & RAG/AI Disclosures](#6-ml-forecasting--ragai-disclosures)
7. [Power BI & Enterprise Export Disclosures](#7-power-bi--enterprise-export-disclosures)
8. [Backend REST & SSE API Reference (29 Endpoints)](#8-backend-rest--sse-api-reference-29-endpoints)
9. [Security, Firebase Auth & Outstanding Authorization Gap](#9-security-firebase-auth--outstanding-authorization-gap)
10. [Getting Started, Testing & Docker Deployment](#10-getting-started-testing--docker-deployment)
11. [Known Limitations & Production Blockers](#11-known-limitations--production-blockers)

---

## 1. Phased Architecture (Phases 1–6 · Zero PostgreSQL)

| Phase | Milestone | Implemented Capabilities |
| :---: | :--- | :--- |
| **Phase 1** | Repository Audit & Readiness | Initial codebase audit, mathematical review, data quality report, and roadmap (`docs/audit/`, `audit/`) |
| **Phase 2** | Security, Math Fixes & CI | `helmet`, CORS allowlist, `express-rate-limit`, Zod payload validation, Digital Twin PCI continuity fix, Unlevered FCFF/DSCR separation, lazy-loaded code splitting, Vitest + Supertest CI |
| **Phase 3** | Firebase Cloud Layer & Leaflet GIS | Firebase Firestore + Google Auth RBAC (`Admin` / `Analyst`), hardened `firestore.rules`, SHA-256 provenance console, Admin verified district overrides, interactive Leaflet `EPSG:4326` GIS (synthetic boundaries) with Haversine geodesic buffers |
| **Phase 4** | Classical ML, SHAP, ETS & Experimental GCN | Pure-TypeScript ML suite (`src/ml/`): Stratified K-Fold Random Forest & Softmax GBDT, exact Jacobi covariance PCA + K-Means++, 48-permutation Game-Theoretic SHAP, Liu-Ting-Zhou Isolation Forest, Holt Damped-Trend ETS walk-forward backtesting, and experimental 2-layer Kipf-Welling Spatial GCN vs Non-Spatial MLP (`A = I`) |
| **Phase 5** | Hybrid Lexical/TF-IDF RAG, Agentic Tools & SSE | Zero-SQL Hybrid BM25 + **local** TF-IDF unigram/char-3-gram cosine RRF corpus index (`src/ai/ragEngine.ts`), **15** Zod-validated deterministic analytical tools (`src/ai/agentTools.ts`), stateless (`store: false`) multi-turn Gemini Interactions API SSE orchestrator (`src/ai/orchestrator.ts`), and post-generation policy ID + numeric grounding audit |
| **Phase 6** | Real-Time Jobs, Power BI Feeds, PDF/XLSX & DevOps | In-memory server-authoritative Async Compute Queue (`src/jobs/jobManager.ts`) + `/api/v1/events/stream` SSE broadcast, zero-SQL Power BI Star Schema JSON/CSV/Power Query `.m` feeds (`src/bi/semanticExport.ts`), `PDFKit` briefs & 4-page cabinet dossiers, 5-sheet `ExcelJS` workbooks, Prometheus `/api/v1/metrics`, non-root multi-stage `Dockerfile`, `docker-compose.yml`, and runbook |

---

## 2. Technology Stack & System Architecture

| Layer | Technologies Implemented |
| :--- | :--- |
| **Frontend** | React `19.0.1`, TypeScript, Vite `8.3.0`, Tailwind CSS v4 (Light & Dark Mode), 12 Lazy-Loaded Workspaces, `CommandPalette` |
| **Visualisation & GIS** | Recharts `3.11.3`, Leaflet `1.9.4` `EPSG:4326` Interactive GeoJSON Map (synthetic 8-vertex rings) + Schematic Contiguity View |
| **Cloud Persistence & Auth** | Firebase Firestore + Firebase Authentication (Google Sign-In RBAC) with `firestore.rules` (Zero PostgreSQL) |
| **Backend Server** | Node.js `22`, Express `4.21.2` (`server.ts`, 29 `/api/v1/*` endpoints), `helmet`, `cors`, `express-rate-limit`, `zod` |
| **ML, RAG & AI Engine** | Pure-TypeScript ML (`src/ml/`), Hybrid BM25 + Local TF-IDF Dense RRF (`src/ai/ragEngine.ts`), 15 Deterministic Tools (`src/ai/agentTools.ts`), Server-side `@google/genai` (`store: false`, streaming SSE) |
| **BI & Enterprise Exports** | `PDFKit` District Briefs & 4-page Cabinet Dossiers (`.pdf`), `ExcelJS` 5-sheet Workbooks (`.xlsx`), Power BI Star Schema JSON/CSV feeds & Power Query `.m` template |
| **Testing & DevOps** | Vitest + Supertest (20 test files, 103 tests), GitHub Actions CI, Multi-stage `Dockerfile`, `docker-compose.yml`, Prometheus `/api/v1/metrics` |

---

## 3. All 12 Interactive Workspaces & Specialized Panels

### Intelligence Core
1. **Executive Power BI (`src/components/ExecutiveDashboard.tsx`)** — Macro region slicers, Current vs Constant pricing, 6-slider DEI sensitivity, Power BI DAX/feeds viewer, Async Compute Queue, and 26-district sortable matrix with CSV and `.xlsx` export.
2. **District Comparator (`src/components/DistrictComparisonModule.tsx`)** — Head-to-head multi-district comparison across GDDP, PCI, sectoral shares, and DEI sub-indices.
3. **GIS & Spatial Map (`src/components/GisSpatialModule.tsx`)** — Interactive Leaflet `EPSG:4326` choropleth (synthetic 8-vertex rings), 9 real-coordinate AP hubs, WGS84 Haversine km buffers, `.geojson` upload override, Global Moran's I, and schematic contiguity toggle.
4. **Livestock & Crosswalk (`src/components/LivestockCrosswalkModule.tsx`)** — Historical 2007 vs 2019 Cattle & Buffalo census preserving the original 13-district geography (non-disaggregation discipline), 12-year CAGR, density per km², and the 13-to-26 crosswalk.

### Simulation & Finance
5. **2047 Digital Twin (`src/components/DigitalTwinModule.tsx`)** — What-If scenario levers, 2019–2047 GDDP/PCI trajectories with smooth PCI continuity, Firestore cloud-synced scenarios, Holt Damped-Trend ETS backtest, plus **Swarna Andhra 2047** (`SwarnaAndhra2047Panel.tsx`), **Clean Energy Grid** (`CleanEnergyGridPanel.tsx`), and **Workforce Dividend** (`WorkforceDividendPanel.tsx`).
6. **Investment & Monte Carlo (`src/components/InvestmentMonteCarloModule.tsx`)** — 8-sector IOS matrix, Unlevered FCFF DCF calculator (NPV, Project IRR, Payback, after-tax DSCR), seeded 1,000-trial Monte Carlo NPV histogram, ±15% Tornado sensitivity, and **Dairy Value Chain** (`DairyValueChainPanel.tsx`).
7. **Capital Optimizer (`src/components/CapitalOptimizerModule.tsx`)** — Statewide capital allocation & Pareto frontier (`PortfolioFrontierPanel.tsx`), multi-objective budget optimizer (`src/utils/budgetOptimizer.ts`), and **Fiscal Sustainability** (`FiscalSustainabilityPanel.tsx`).
8. **Shock Stress Lab (`src/components/ShockStressLabModule.tsx`)** — Macro-shock & spatial resilience stress testing (`src/utils/stressTestEngine.ts`) and **Logistics Network** (`LogisticsNetworkPanel.tsx`).

### Governance & AI
9. **ML Lab, SHAP & Risk (`src/components/MlXaiRiskModule.tsx`)** — Stratified K-Fold Random Forest & Softmax GBDT, Jacobi PCA + K-Means++, 48-Permutation SHAP waterfall, Isolation Forest + experimental 2-Layer Spatial GCN vs Non-Spatial MLP benchmark, and Firestore Risk Reviews.
10. **Policy & AI Research (`src/components/PolicyAiResearchModule.tsx`)** — Live SSE multi-turn streaming research assistant with Stop/Cancel, 15 deterministic tools, clickable RAG excerpts, grounding audit badge, Hybrid RAG Corpus Search, 4-type Report Studio, SHA-256 dataset uploads, and Admin overrides.
11. **Policy ROI & Corridors (`src/components/PolicyIncentiveLabModule.tsx`)** — Policy incentive ROI & industrial corridor simulation (`src/utils/policyIncentiveEngine.ts`).
12. **BI, Exports & Batch (`src/components/EnterpriseBiExportModule.tsx`)** — Enterprise BI semantic feeds, PDF/XLSX/Cabinet Dossier exports, and live server-authoritative compute batch console.

---

## 4. Original 50-Chapter Blueprint Cross-Reference Matrix

Restores the **exact original chapter titles and numbering (Parts 1–10, Chapters 1–50)** from `docs/audit/50_CHAPTER_TRACEABILITY_MATRIX.md`.

### Part 1 — Research Foundation and Project Planning (Chapters 1–5)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | Introduction to the Project & Objectives | Shell (`App.tsx`) | 12-workspace AP economic intelligence platform (`README.md`, `App.tsx`) | `Implemented and verified` | Keep aligned with official data ingestion |
| **2** | Literature Review & Research Gaps | Policy & AI Research | Research themes & policy synthesis (`PolicyAiResearchModule.tsx`) | `Implemented but not verified` | Add formal academic citation store & E2E test |
| **3** | Economic Profile of Andhra Pradesh & 26 Districts | Executive Power BI | 26-district profiles (`src/data/apDistricts.ts`) | `Simulated or illustrative` | Replace calibrated baselines; fix 25/26 PCI mismatch |
| **4** | Problem Statement, Research Questions & Scope | Policy & AI Research | Prompt suggestions & research framing (`App.tsx`, `PolicyAiResearchModule.tsx`) | `Implemented but not verified` | Bind question templates to official DES tables |
| **5** | Research Methodology & Project Architecture | Full-Stack (`server.ts`) | React 19 + Express 4 + TS ML + Hybrid RAG (`server.ts`, `src/ml/`, `src/ai/`) | `Implemented and verified` | Add Express Firebase ID token verification |

### Part 2 — Official Data Sources, Historical Livestock & Boundary Crosswalk (Chapters 6–10)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **6** | Official Government Data Sources & Acquisition | Policy & AI Research | `DATA_SOURCE_REGISTRY` (`DS-001`–`DS-008`, `apSupplemental.ts`) | `Blocked by data availability` | Ingest raw official files, URLs & SHA-256 manifests |
| **7** | District Economic Indicators Catalogue (GDDP, NDDP, PCI, GVA) | Executive Power BI | Indicator schema (`economic.ts`, `apDistricts.ts`) | `Simulated or illustrative` | Replace uniform `0.90` NDDP/GDDP & `0.642` deflator |
| **8** | Agricultural, Industrial & Infrastructure Datasets | GIS & Executive | 9 hubs & crop/infra fields (`apDistricts.ts`) | `Blocked by data availability` | Ingest official Season & Crop, ASI/MSME & OSM/APMB data |
| **9** | Historical Livestock Census Analysis (2007 vs 2019, 13 Districts) | Livestock & Crosswalk | 13-district 2007/2019 totals, CAGR, density (`apSupplemental.ts`, `LivestockCrosswalkModule.tsx`) | `Blocked by data availability` | Replace `14.07M` illustrative 2019 total with official DAHD (~`10.82M`) |
| **10** | 13-to-26 District Reorganisation & Boundary Harmonisation | Livestock & Crosswalk | Non-disaggregated 13-to-26 crosswalk (`DISTRICT_CROSSWALK`) | `Blocked by data availability` | Reconcile `680` → `679` mandals with AP Gazette G.O. citations |

### Part 3 — Data Engineering, Statistical Analysis & Economic Indicators (Chapters 11–15)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **11** | Data Preprocessing & Quality Assurance (Python/Pandas) | Policy & AI Research | TS dataset importer & validation (`datasetImporter.ts`, `tests/datasetImporter.test.ts`) | `Partially implemented` | Add automated Python/Pandas ETL & QA pipeline if required |
| **12** | Exploratory Data Analysis & Statistical Profiling | Executive & ML Lab | Means, Z-scores, HHI, regional summaries (`analytics.ts`, `tests/analytics.test.ts`) | `Implemented and verified` | Add distribution normality & panel diagnostics |
| **13** | Feature Engineering for District Intelligence | ML Lab | `ML_FEATURE_DEFS` (`src/ml/mlCore.ts`), HHI & normalisation (`analytics.ts`) | `Implemented and verified` | Add multi-year lag features once panel data exists |
| **14** | Composite District Economic Development Index (DEI) | Executive Power BI | 6-dimension weighted DEI + live sliders (`analytics.ts`, `ExecutiveDashboard.tsx`) | `Implemented and verified` | Bind to verified official district indicators |
| **15** | Analytical Data Warehouse & Star Schema Design | BI & Exports | Zero-SQL 5-table Star Schema JSON/CSV (`src/bi/semanticExport.ts`) | `Simulated or illustrative` | Provision SQL warehouse if DirectQuery is required |

### Part 4 — Economic Intelligence and Machine Learning (Chapters 16–20)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **16** | District-Wise Economic Performance Analysis | Executive & Comparator | Regional/price slicers, KPIs, 26-district grid (`ExecutiveDashboard.tsx`, `DistrictComparisonModule.tsx`) | `Implemented and verified` | Bind to verified AP DES dataset |
| **17** | Sector-Wise Economic Structure & Diversification | Executive Power BI | Regional Primary/Secondary/Tertiary GVA & HHI (`analytics.ts`) | `Implemented and verified` | Expand to sub-sector GVA once DES tables load |
| **18** | Supervised ML District Classification (RF, XGBoost, LightGBM) | ML Lab | Stratified 4-fold RF & Softmax GBDT (`classificationShap.ts`, `tests/ml.test.ts`) | `Implemented and verified` | `N=26` caveat; no XGBoost/LightGBM |
| **19** | Unsupervised Clustering & Pattern Discovery (K-Means, DBSCAN, PCA) | ML Lab | Cyclic Jacobi PCA & K-Means++ (`pcaKmeans.ts`, `tests/ml.test.ts`) | `Implemented and verified` | Add DBSCAN if required; `N=26` caveat |
| **20** | Advanced Ensemble Models & Hyperparameter Optimisation | ML Lab | Parameterised K/folds/seed CV pipeline (`mlCore.ts`, `/api/v1/ml/pipeline`) | `Partially implemented` | No Optuna/MLflow or stacked ensembles |

### Part 5 — Advanced Predictive Intelligence and Explainable AI (Chapters 21–25)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **21** | Economic Forecasting & Time-Series Analysis (ARIMA, Prophet, ETS) | 2047 Digital Twin | Holt Damped-Trend ETS `(A,Ad,N)` walk-forward (`anomalyGnnForecast.ts`) | `Simulated or illustrative` | Operates on back-casted 2019–2025 series; no ARIMA/Prophet |
| **22** | Deep Learning for Economic Prediction (LSTM, GRU, TFT) | ML Lab | Non-spatial 2-layer MLP baseline (`trainTwoLayerGraphNet` with `A=I`) | `Not implemented` | No LSTM, GRU, or TFT deep-learning forecasting |
| **23** | Spatial Graph Neural Networks (GCN, GAT, GraphSAGE) | ML Lab & GIS | Experimental 2-layer Kipf-Welling Spatial GCN vs MLP (`anomalyGnnForecast.ts`, `tests/ml.test.ts`) | `Partially implemented` | `N=26` transductive CV only; no GAT or GraphSAGE |
| **24** | Explainable AI (SHAP, LIME & Feature Attribution) | ML Lab | 48-permutation Monte Carlo SHAP (`classificationShap.ts`, `tests/ml.test.ts`) | `Implemented and verified` | `explainerModel` fit on `XFull`; no LIME |
| **25** | Economic Risk, Anomaly & Early Warning Detection | ML Lab | Liu-Ting-Zhou Isolation Forest + Firestore `riskReviews` (`anomalyGnnForecast.ts`) | `Implemented and verified` | Calibrate outlier threshold (`0.56`) on official data |

### Part 6 — Investment Intelligence, Financial Modelling & Economic Digital Twin (Chapters 26–30)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **26** | Investment Opportunity Intelligence (IOS & Sector Ranking) | Investment & Monte Carlo | 8-sector IOS matrix across 26 districts (`analytics.ts`, `InvestmentMonteCarloModule.tsx`) | `Implemented and verified` | Bind to verified district inputs |
| **27** | Financial Feasibility Modelling (CAPEX, OPEX, NPV, IRR, DSCR) | Investment & Monte Carlo | Unlevered FCFF DCF, bisection IRR, Payback, after-tax CFADS/DSCR (`analytics.ts`, `tests/analytics.test.ts`) | `Implemented and verified` | Add separate FCFE equity view if required |
| **28** | Multi-Horizon Scenario Modelling (2034 & 2047) | 2047 Digital Twin | Constrained/Baseline/Optimistic presets, 2034/2047 trajectories (`DigitalTwinModule.tsx`, `vision2047Engine.ts`) | `Implemented and verified` | Replace illustrative baseline inputs |
| **29** | Monte Carlo Simulation & Probabilistic Risk Analysis | Investment & Monte Carlo | Seeded `Mulberry32` + Box-Muller 1,000-trial simulation, ±15% Tornado (`analytics.ts`, `tests/analytics.test.ts`) | `Implemented and verified` | None for core algorithm |
| **30** | Interactive Economic Digital Twin Architecture | Digital Twin, Capital & Stress | Digital Twin + Capital Optimizer, Shock Stress Lab & 7 sector panels (`src/utils/*.ts`) | `Implemented and verified` | Add live telemetry feeds if required |

### Part 7 — Government Policy Intelligence & Agentic AI (Chapters 31–35)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **31** | Government Policy & Scheme Intelligence Knowledge Base | Policy & AI & Policy ROI | 6 AP 2024–29 policies (`AP_POLICIES`) + Incentive ROI (`policyIncentiveEngine.ts`) | `Partially implemented` | Ingest official G.O. PDFs with G.O. numbers & URLs |
| **32** | Retrieval-Augmented Generation (RAG) & Vector Search | Policy & AI Research | Hybrid BM25 + **local** TF-IDF unigram/char-3-gram RRF (`ragEngine.ts`, `tests/ragAgent.test.ts`) | `Partially implemented` | No neural vector embeddings (`gemini-embedding` / `pgvector`) |
| **33** | Multi-Agent AI Orchestration & Tool Execution | Policy & AI Research | **15** Zod-validated deterministic tools (`agentTools.ts`) + `orchestrator.ts` | `Implemented and verified` | Expand tests to cover all 15 tools (currently 5+ tested) |
| **34** | Natural Language Economic Research Assistant & Multilingual Support | Policy & AI Research | Live SSE multi-turn assistant (`en` & `te-en`), `/api/v1/ai/chat/stream` | `Partially implemented` | Live Gemini calls require `GEMINI_API_KEY` |
| **35** | Hallucination Control, Grounding Verification & AI Guardrails | Policy & AI Research | `verifyResponseCitationsAndNumbers` (`orchestrator.ts`), `<user_question>` delimiters, Zod | `Implemented and verified` | Validate `te-en` glossary against official terminology |

### Part 8 — Data Engineering & Full-Stack Application Development (Chapters 36–40)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **36** | Automated Data Integration & ETL Intelligence | Policy & AI Research | Manual SHA-256 `datasetImporter.ts` exists (`tests/datasetImporter.test.ts`) | `Not implemented` | Build automated external MoSPI/RBI/DES ETL pipelines |
| **37** | Enterprise System Architecture & Microservices | Full-Stack | Monolithic Node 22 + Express 4 + React 19 + Docker (`server.ts`, `Dockerfile`) | `Implemented and verified` | Optional microservice split if Python ML is added |
| **38** | React & TypeScript Frontend Engineering | All 12 Workspaces | 12 lazy-loaded workspaces, Light/Dark mode, `tsc` + `vite build` pass | `Implemented but not verified` | Add Playwright E2E / React Testing Library DOM tests |
| **39** | Node.js & Express Backend API Engineering | Backend (`server.ts`) | 29 `/api/v1/*` endpoints with `helmet`, `cors`, `express-rate-limit`, `zod` (`tests/api.test.ts`) | `Implemented and verified` | Add Firebase ID token verification middleware |
| **40** | Secure Database Design, Authentication & RBAC | Auth & Firestore | Google Sign-In + `Admin`/`Analyst` RBAC + `firestore.rules` (`tests/firestore.rules.test.ts`) | `Partially implemented` | Express `/api/v1/*` routes lack `verifyIdToken` middleware |

### Part 9 — GIS Intelligence and Enterprise Business Intelligence (Chapters 41–45)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **41** | GIS & Geospatial Economic Intelligence | GIS & Spatial Map | Leaflet `EPSG:4326`, 9 hubs, Haversine km buffers, Moran's I (`GisSpatialModule.tsx`, `tests/gisGeo.test.ts`) | `Simulated or illustrative` | Replace synthetic 8-vertex rings (`apGeoJson.ts`) with Survey of India polygons |
| **42** | Real-Time Analytical Updates & Event Streaming | Executive & BI | In-memory `AsyncJobManager` (`jobManager.ts`) + `/api/v1/events/stream` SSE (`tests/phase6ExportJobs.test.ts`) | `Implemented and verified` | Persist job state beyond process memory |
| **43** | Enterprise Business Intelligence & Power BI Architecture | Executive & BI | 5-table Star Schema JSON/CSV + Power Query `.m` (`semanticExport.ts`, `/api/v1/bi/*`) | `Partially implemented` | No validated `.pbix` file, Power BI Embedded, or DirectQuery SQL warehouse |
| **44** | DAX Semantic Layer & Analytical Measures | Executive & BI | Copyable DAX measure templates (`semanticExport.ts`) | `Simulated or illustrative` | Validate DAX inside a real `.pbix` model |
| **45** | Executive Decision-Support Dashboards & Data Exports | Executive & BI | CSV, `PDFKit` District Brief, 5-sheet `ExcelJS` workbook (`tests/phase6ExportJobs.test.ts`) | `Implemented and verified` | Add browser E2E download verification |

### Part 10 — Validation, Deployment, Research Outcomes and Conclusion (Chapters 46–50)
| Ch. | Original Chapter Title | Workspace | Implemented Feature & Evidence | Status | Remaining Work |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **46** | Automated Reporting & Decision Support | Policy & BI | 4-type Markdown report studio + `PDFKit` 4-page Cabinet Dossier (`tests/cabinetDossier.test.ts`) | `Implemented and verified` | Embed official G.O. provenance once ingested |
| **47** | Software, Data & Model Testing and Validation | `tests/` | 20 Vitest + Supertest suites, 103/103 tests passing, 94.96% stmts / 95.29% lines | `Implemented and verified` | Add UI/DOM/E2E browser tests |
| **48** | Responsible AI, Ethics, Governance & Transparency | Policy & ML Lab | Grounding audit, SHA-256 provenance, Admin overrides, explicit disclaimers | `Implemented and verified` | Enforce backend auth on write/AI endpoints |
| **49** | Deployment Engineering, CI/CD & Production Monitoring | DevOps | GitHub Actions CI, `Dockerfile`, `docker-compose.yml`, `/api/v1/metrics` | `Partially implemented` | Complete public cloud deployment & verify live URL |
| **50** | Research Outcomes, Limitations & Future Roadmap | Documentation | `README.md`, `docs/FINAL_CLIENT_SUBMISSION/*`, `audit/*` | `Implemented and verified` | Update empirical findings after official data ingestion |

---

## 5. Data & GIS Disclosures

- **25/26 District PCI Reconciliation Issue (`src/data/apDistricts.ts`):** `populationLakhs` sums to `497.99` Lakhs (~2011 Census scale) while `gddpCurrentCr` (`1,682,420` Cr) and `perCapitaIncomeRs` are 2024–25 baselines. Only `srikakulam` matches `PCI = (NDDP * 100) / Population` (`180,100`); 25 of 26 districts diverge by >1%.
- **Uniform Ratios & Synthetic History:** `nddpCurrentCr / gddpCurrentCr` is uniformly `0.8999–0.9001`; `gddpConstantCr / gddpCurrentCr` is uniformly `0.6413–0.6433`; 2019–2024 values are algebraically back-casted via `buildHistory()`.
- **680 vs 679 Mandal Discrepancy (`src/data/apSupplemental.ts`):** Both `AP_DISTRICTS` and `DISTRICT_CROSSWALK` sum to `680` mandals (`+1` above official `679`), and all 13 crosswalk rows are marked `'Pending Gazette Verification'`.
- **Unverified Livestock Baselines (`HISTORICAL_LIVESTOCK_13`):** Preserves 13 original pre-2022 districts without disaggregation (`15,600,500` in 2007 → `14,072,700` in 2019; CAGR `-0.86%`), but 2019 totals (`14.07M`) diverge from official 20th Livestock Census AP totals (~`10.82M`).
- **Missing Official Source Files:** `DATA_SOURCE_REGISTRY` (`DS-001`–`DS-008`) has `ILLUSTRATIVE_BASELINE` / `PENDING_INGESTION` statuses with no raw files, URLs, or SHA-256 checksums.
- **Synthetic District Polygons (`src/data/apGeoJson.ts`):** `AP_DISTRICT_GEO` uses `buildFacetedRing()` to generate synthetic 8-vertex rings around centroids—**not** official Survey of India `EPSG:4326` administrative boundaries.

---

## 6. ML, Forecasting & RAG/AI Disclosures

- **Classical ML (`src/ml/`):** Genuine pure-TS implementations of `RandomForestClassifier`/`Regressor`, `GradientBoostedClassifier` (Softmax GBDT), cyclic Jacobi covariance `PCA`, `K-Means++` (`k=3..6`), Liu-Ting-Zhou `IsolationForest`, and 48-permutation Monte Carlo `SHAP` (with `explainerModel` fit on `XFull`).
- **Experimental Spatial GCN & Non-Spatial MLP (`src/ml/anomalyGnnForecast.ts`):** 2-layer Kipf-Welling Spatial GCN benchmarked against a 2-layer Non-Spatial MLP (`A = I`) on 4-fold transductive CV. **No GAT or GraphSAGE** is implemented.
- **Time-Series Forecasting:** Holt Damped-Trend ETS `(A,Ad,N)` walk-forward backtesting on back-casted 2019–2025 series. **No LSTM, GRU, or Temporal Fusion Transformer (TFT)** deep-learning forecasting is implemented.
- **26-District Sample-Size Limitation (`N = 26`):** 4-fold CV leaves ~6–7 test districts per fold, and the 97-parameter GCN trains on ~19–20 nodes per fold; reported metrics verify algorithm execution rather than generalizable out-of-sample predictive accuracy.
- **Hybrid Retrieval (`src/ai/ragEngine.ts`):** Combines BM25 with **local** TF-IDF word unigram + character 3-gram cosine similarity via RRF. **No external neural vector embeddings (`gemini-embedding`, `pgvector`, Qdrant)** are implemented.

---

## 7. Power BI & Enterprise Export Disclosures

- **Implemented:** Zero-SQL 5-table Star Schema JSON/CSV feeds (`/api/v1/bi/semantic-model`, `/api/v1/bi/tables/:tableName`), downloadable Power Query `.m` template (`/api/v1/bi/powerbi-template.m`), copyable DAX measure templates, `PDFKit` District Briefs & 4-page Cabinet Dossiers, and 5-sheet `ExcelJS` workbooks.
- **Not Currently Available:** A validated Microsoft Power BI `.pbix` file, Power BI Embedded token service, and live DirectQuery SQL warehouse.

---

## 8. Backend REST & SSE API Reference (29 Endpoints)

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/v1/health` | `GET` | Service health check, district count, and UTC timestamp |
| `/api/v1/districts` | `GET` | Computed 26-district analytical profiles |
| `/api/v1/ml/pipeline` | `GET` | Full Phase 4 ML pipeline (`?k=3..6&folds=3..5&seed=1..99999`) |
| `/api/v1/ml/forecast/:districtId` | `GET` | Holt Damped-Trend ETS walk-forward forecast (`?horizon=3..10`) |
| `/api/v1/rag/search` | `GET` | Hybrid BM25 + Local TF-IDF Dense RRF search (`?q=...&sourceType=...&topK=1..10`) |
| `/api/v1/ai/chat/stream` | `POST` | Stateless multi-turn agentic SSE stream with **15** deterministic tools & grounding audit |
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
| `/api/v1/events/stream` | `GET` | Live Server-Sent Events stream broadcasting job snapshots & updates |
| `/api/v1/metrics` | `GET` | Prometheus text exposition (`text/plain; version=0.0.4`) process, HTTP, SSE & job metrics |

---

## 9. Security, Firebase Auth & Outstanding Authorization Gap

- **Implemented Controls (`server.ts`, `src/lib/authFetch.ts`, `firestore.rules`):** Production `helmet` CSP + `X-Frame-Options: SAMEORIGIN`, CORS allowlist, `express-rate-limit`, `zod` validation, `64kb` JSON limit, server-only `GEMINI_API_KEY`, `<user_question>` prompt-injection delimiters, sanitized errors, Firebase Google Sign-In (`email_verified == true`), schema-enforced Firestore RBAC (`Admin` / `Analyst`), RS256 Firebase ID token verification middleware (`verifyFirebaseIdToken` on `/api/v1/ai/*`, `POST /api/v1/jobs`, and `POST /api/v1/export/cabinet-dossier.pdf`), production fail-closed `REQUIRE_API_AUTH=true` startup guard, and frontend Bearer token attachment + 401 refresh (`authFetch.ts`).
- **Remaining Security Gaps:** `<a href>` GET exports (`/api/v1/export/brief.pdf`, `/api/v1/export/workbook.xlsx`) and `EventSource` (`/api/v1/events/stream`) remain rate-limited public endpoints; `npm audit` reports 3 transitive vulnerabilities in `exceljs@4.4.0` (`unzipper`, `uuid`, outbound-only usage). See `docs/FINAL_CLIENT_SUBMISSION/FINAL_SECURITY_REPORT.md`.

---

## 10. Getting Started, Testing & Docker Deployment

```bash
# 1. Configure .env from .env.example (GEMINI_API_KEY, APP_URL)
npm install              # Install dependencies
npm run dev              # Start Express + Vite dev server on port 3000
npm run lint             # TypeScript strict check (tsc --noEmit) -> 0 errors
npm test                 # Run all 20 suites / 103 tests -> 103 passed
npm run test:coverage    # V8 coverage -> 94.96% Stmts / 95.29% Lines (tested modules)
npm run build            # Vite production bundle -> built in 1.99s
```

Docker & Cloud Deployment:
```bash
cp .env.example .env
docker compose up --build -d
```
See `docs/operations/PRODUCTION_RUNBOOK.md` and `docs/FINAL_CLIENT_SUBMISSION/FINAL_DEPLOYMENT_GUIDE.md`.

---

## 11. Known Limitations & Production Blockers

1. **Missing Express Auth Middleware:** Add Firebase Admin SDK `verifyIdToken` middleware on `/api/v1/ai/*`, `/api/v1/jobs`, and restricted routes.
2. **Unverified / Illustrative Datasets:** Resolve the 25/26 PCI mismatch, 680 vs 679 mandals, 2019 livestock divergence (`14.07M` vs ~`10.82M`), back-casted history, and synthetic 8-vertex `apGeoJson.ts` polygons with official AP DES, DAHD, AP Gazette, and Survey of India files.
3. **No Automated Browser/DOM E2E Suite:** React UI components in `src/components/` compile and serve HTTP `200`, but interactive UI testing across all 12 workspaces is not automated.
4. **No Public Production Deployment:** Public cloud deployment and live custom-domain verification remain pending.
5. **In-Memory Job Queue & Local RAG:** `AsyncJobManager` resets on restart; `ragEngine.ts` uses local TF-IDF dense vectors rather than external neural embeddings.
