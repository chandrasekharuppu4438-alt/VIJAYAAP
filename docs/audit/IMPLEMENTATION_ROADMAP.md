# Phased Implementation Roadmap — AP Economic Intelligence AI

**Audit Phase:** Phase 1 — Engineering Readiness & Sequenced Remediation Plan  
**Audit Date:** 2026-12-26  
**Governing Principle:** **Non-destructive evolution.** Preserve the working 7-workspace React/TypeScript UI and Express server while systematically resolving security blockers, mathematical defects, scientific mislabeling, data provenance gaps, and enterprise architecture layers.

---

## Sequencing Overview

| Phase | Name | Primary Goal | Unblocks |
| :---: | :--- | :--- | :--- |
| **Phase 2** | **Security Hardening, Math Bug Fixes, Scientific Honesty & Automated Testing** | Eliminate immediate security/cost risks, fix all 4 formula/chart bugs, correct misleading ML/provenance labels, split JS bundle, and establish Vitest + Supertest CI baseline. | Safe staging deployment & regression protection |
| **Phase 3** | **Firebase Firestore Cloud Layer, Google Auth RBAC, Data Ingestion & Leaflet GIS** | Provision Firebase Firestore + Firebase Auth (zero PostgreSQL), hardened RBAC security rules, SHA-256 dataset provenance console, Admin verified district overrides, cloud-synced Digital Twin scenarios & Risk Reviews, and interactive Leaflet `EPSG:4326` GIS with Haversine geodesic buffers. | Multi-device cloud persistence, provenance governance & true geographic spatial analysis |
| **Phase 4** | **Trained ML, Game-Theoretic SHAP, ETS Backtesting & Spatial GCN Engine** | Implement genuine Random Forest & Softmax GBDT CV classifiers, Jacobi PCA + K-Means++ (Silhouette/Davies-Bouldin), Permutation Shapley (SHAP), Isolation Forest, Holt's Damped-Trend ETS walk-forward forecasting, and 2-layer Spatial GCN vs MLP benchmark in pure TypeScript + Express APIs (zero PostgreSQL / zero external Python runtime risk). | Authentic, live-retrainable ML/XAI/forecasting outcomes |
| **Phase 5** | **Hybrid BM25+Semantic RAG, Multi-Turn Agentic Orchestration & Streaming SSE** | Replace prompt stuffing with chunked Hybrid BM25 + Dense Semantic RRF retrieval (zero PostgreSQL), 5 deterministic analytical tools, stateless multi-turn SSE streaming, and deterministic citation/numeric grounding verification. | Low-latency, auditable enterprise AI assistant |
| **Phase 6** | **Real-Time Events, Power BI Semantic Layer, PDF/XLSX Export & DevOps** | Add server-authoritative async compute jobs + live SSE stream, Power BI Star Schema REST/CSV/`.m` semantic feeds, formatted PDFKit & ExcelJS exports, Prometheus metrics, Docker, and Firestore backup runbook (zero PostgreSQL). | Full production enterprise readiness |

---

## Phase 2 — Security Hardening, Bug Fixes, Scientific Honesty & Test Suite (Completed)

**Status:** Completed and verified with Vitest + Supertest CI baseline.

### Exact Code Changes & Impact Assessment

| Target File | Action | Concrete Change | Impact on Existing App |
| :--- | :---: | :--- | :--- |
| `package.json` | Modify | Add runtime security packages (`zod`, `express-rate-limit`, `helmet`, `cors`) and dev test packages (`vitest`, `@vitest/coverage-v8`, `supertest`, `@types/supertest`). Add `"test"` and `"test:coverage"` scripts. | Zero breaking UI changes; enables automated regression testing and API protection. |
| `server.ts` | Modify | 1. Add `helmet`, explicit `cors` allowlist, and `express.json({ limit: '64kb' })`.<br>2. Add `express-rate-limit` on `/api/v1/ai/*` (e.g., 10 req/15 min per IP) and general limiter on `/api/v1/*`.<br>3. Add Zod schemas validating `query` (`1..1500` chars), `selectedDistrictId` (valid 26-district ID), `language` (`'en' \| 'te-en'`), and `reportType` (strict 4-value enum).<br>4. Wrap Gemini calls in an explicit `AbortController` timeout (`35s`–`45s`) and sanitize all `5xx` error responses (no raw SDK stack/message leak).<br>5. Add optional API-key / bearer-token middleware hook ready for Phase 3 auth. | Protects `GEMINI_API_KEY` budget from abuse, stops invalid/oversized prompts, and prevents gateway hangs. |
| `src/utils/analytics.ts` | Modify | 1. **Fix Digital Twin PCI continuity (`line 464`)**: Scale projected PCI smoothly from the district's base-year reported PCI using simulated GDDP growth and population growth (`basePci * (simGddp / baseGddp) / (simPop / basePop)`) to eliminate the `+38%` 2025→2026 jump.<br>2. **Fix Project Finance methodology (`lines 342–352`)**: Clearly separate Unlevered Free Cash Flow (`FCFF = EBIT*(1-t) + Depreciation`, discounted at WACC) from Debt Service (`CFADS = EBITDA - CashTax`, yielding true after-tax `DSCR`), and expose explicit Levered Equity IRR alongside Project IRR.<br>3. Rename internal helper docs/comments to distinguish deterministic heuristics from trained ML models. | Fixes mathematical inaccuracies in Digital Twin and Investment Finance while keeping all TypeScript types backward-compatible. |
| `src/components/DigitalTwinModule.tsx` | Modify | Fix Recharts prediction-interval fan chart (`lines 249–266`) to render a true `[lowerBandCr, upperBandCr]` range band (using range area data tuple or stacked `[lower, spread]` band with transparent base) instead of filling down to `0`. | Fixes misleading visual uncertainty shading in Module 4. |
| `src/components/InvestmentMonteCarloModule.tsx` | Modify | Normalize Tornado chart bar widths against `Math.max(...tornado.map(t => Math.max(Math.abs(t.lowImpactCr), Math.abs(t.highImpactCr))))` instead of hardcoded `* 1.1`. | Accurate proportional sensitivity bars across all project CAPEX scales. |
| `src/components/MlXaiRiskModule.tsx` | Modify | Relabel simulated analytics honestly until Phase 4 Python ML lands: "SHAP" → `"Additive DEI Feature Attribution (Linear)"`, "K-Means PCA" → `"Rule-Based Archetype & Composite 2D Projection"`, "Class A–D ML" → `"DEI Tier Classification (Deterministic)"`, with a clear `"Simulated Analytical Baseline — Pending Phase 4 Trained ML"` badge. | Restores full scientific integrity without removing any interactive visualisations. |
| `src/components/GisSpatialModule.tsx` | Modify | Relabel `"GNN Topology"` → `"Spatial Contiguity Graph (26 Nodes · 53 Edges)"` and display explicit `"Schematic SVG Prototype — Approximate Planar Buffer"` indicator until Phase 3 Leaflet/GeoJSON migration. | Prevents misleading geospatial accuracy claims. |
| `src/data/apSupplemental.ts` | Modify | Update `DATA_SOURCE_REGISTRY` statuses from false `PUBLISHED`/`VALIDATED` to honest `PENDING_INGESTION` / `ILLUSTRATIVE_BASELINE`, and update `DISTRICT_CROSSWALK` `verificationStatus` to `'Pending Gazette Verification'` until official files are ingested. | Eliminates false provenance certification in Module 3 and Module 7. |
| `src/App.tsx` & `vite.config.ts` | Modify | Lazy-load the 7 workspace components via `React.lazy()` + `<Suspense>` to drop initial JS chunk below `500 kB`; replace `__dirname` in `vite.config.ts` with `import.meta.dirname`. | Eliminates both Vite build warnings and improves initial load time. |
| `tests/analytics.test.ts` | Create | Comprehensive Vitest unit tests covering DEI weights, HHI, Moran's I symmetry & value, Livestock CAGR/density, Finance FCFF/NPV/IRR/DSCR, Monte Carlo determinism, and Digital Twin PCI continuity. | Guarantees mathematical regressions cannot recur. |
| `tests/dataIntegrity.test.ts` | Create | Automated invariants validating 26 district IDs, 100% GVA sum, adjacency graph symmetry, positive areas/populations, and explicit provenance flags. | Protects dataset quality on every commit. |
| `tests/api.test.ts` | Create | Supertest integration tests for `/api/v1/health`, `/api/v1/districts`, Zod validation `400` cases, rate-limit `429` behavior, and mocked Gemini `/api/v1/ai/research` + `/api/v1/ai/report` responses. | Verifies backend contract without burning live AI quota. |
| `.github/workflows/ci.yml` | Create | Automated CI running `npm run lint`, `npm test`, and `npm run build` on every push/PR. | Establishes repeatable engineering quality gate. |

---

## Phase 3 — Firebase Firestore Cloud Layer, Google Auth RBAC, Data Ingestion & Leaflet GIS (Completed — Zero PostgreSQL)

**Database Architecture:** 100% **Firebase Firestore** + **Firebase Authentication (Google Sign-In)** per project architectural mandate (no PostgreSQL/PostGIS).

### Key Deliverables Implemented
- **Firestore Schema & Hardened Security Rules (`firebase-blueprint.json`, `firestore.rules`, `security_spec.md`)**: Six collections (`/userProfiles`, `/admins`, `/scenarios`, `/riskReviews`, `/datasetUploads`, `/districtOverrides`) protected by email-verified Auth checks, strict ownership invariants, admin-only RBAC, field-level type/range clamping, terminal `resolved` lock on risk reviews, and ESLint security-rules verification.
- **Google Auth & Live Cloud Sync (`src/lib/firebase.ts`, `src/contexts/FirebaseContext.tsx`, `src/services/firestoreService.ts`)**: Popup Google Sign-In, Role badge (`Admin` / `Analyst`), cloud-synced 2034/2047 Digital Twin scenarios (with `localStorage` fallback when signed out), and Firestore-backed Human-in-the-Loop Risk Reviews with analyst notes.
- **Official Dataset Provenance & Admin Verified Overrides (`src/components/PolicyAiResearchModule.tsx`, `src/App.tsx`)**: Client-side Web Crypto SHA-256 dataset manifest registration (`datasetUploads`), Admin verification workflow, and Admin single-district official override publisher (`districtOverrides`) that live-hydrates all 7 analytical workspaces.
- **Interactive Leaflet `EPSG:4326` GIS (`src/data/apGeoJson.ts`, `src/components/GisSpatialModule.tsx`)**: Real WGS84 `EPSG:4326` district polygons & centroids, exact coordinates for all 9 AP ports/airports/SEZs, true geodesic **Haversine** kilometer buffer analysis, runtime official `.geojson` boundary upload override, and a toggle to retain the schematic contiguity view.

---

## Phase 4 — Trained Machine Learning, Game-Theoretic SHAP, ETS Backtesting & Spatial GCN Engine (Completed)

**Status:** Completed and verified via automated Vitest mathematical invariant tests (`tests/ml.test.ts`) and Express Supertest API contract tests (`tests/api.test.ts`).  
**Architecture Note:** Implemented as a zero-dependency pure-TypeScript ML engine (`src/ml/*`) shared directly by Express (`/api/v1/ml/*`) and the React UI—guaranteeing 100% Cloud Run compatibility (`node server.ts`), zero PostgreSQL dependency, and instant live retraining whenever an Admin publishes verified district overrides in Firebase Firestore.

### Key Deliverables Implemented
- **Leak-Free Feature Engineering (`src/ml/mlCore.ts`)**: Deterministic seeded PRNG, 10 leak-free socio-economic/infrastructure predictors (strictly excluding `deiScore`, `rank`, `devClass`, `compositeRiskScore`, `realGrowthPct`), and fold-isolated `StandardScaler`.
- **Exact Jacobi Covariance PCA & K-Means++ (`src/ml/pcaKmeans.ts`)**: Cyclic Jacobi eigendecomposition returning true explained variance ratios and loadings, paired with 12-restart K-Means++ reporting Silhouette scores, Davies-Bouldin indices, and inertia across `k = 3..6`.
- **Stratified K-Fold CV Classifiers & Game-Theoretic SHAP (`src/ml/classificationShap.ts`)**: Bagged CART Random Forest and Softmax Gradient Boosted Decision Trees (`Accuracy`, `Macro-F1`, `Precision`, `Recall`, 4×4 out-of-fold Confusion Matrix), plus 48-permutation Monte Carlo Shapley attribution on a trained Random Forest DEI Regressor satisfying the exact Shapley efficiency axiom ($\phi_0 + \sum \phi_j = \hat{f}(x)$).
- **Isolation Forest, Walk-Forward ETS & 2-Layer Spatial GCN (`src/ml/anomalyGnnForecast.ts`)**: Liu-Ting-Zhou Isolation Forest (`s(x,n)` structural outlier scoring), grid-searched Holt's Damped-Trend ETS with expanding-window walk-forward `MAE`/`RMSE`/`MAPE` backtesting and empirically calibrated 80%/95% intervals, and a 2-layer symmetric normalized Kipf & Welling Spatial GCN benchmarked against an identical Non-Spatial MLP (`A = I`) over fold-isolated transductive CV splits.
- **Validated Express ML Routes & UI Workspaces (`server.ts`, `src/components/MlXaiRiskModule.tsx`, `src/components/DigitalTwinModule.tsx`)**: Zod-validated, rate-limited `GET /api/v1/ml/pipeline` and `GET /api/v1/ml/forecast/:districtId`, upgraded 4-tab ML Lab integrated with Firestore Risk Reviews, and an interactive ETS Walk-Forward Backtest & Forecast panel in Module 4.

---

## Phase 5 — Hybrid BM25+Semantic RAG, Multi-Turn Agentic AI & Streaming SSE (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest RAG/Agent tests (`tests/ragAgent.test.ts`) and Express Supertest SSE/RAG contract tests (`tests/api.test.ts`).  
**Architecture Note:** Implemented with a zero-PostgreSQL, in-memory Hybrid BM25 + Dense Semantic Reciprocal Rank Fusion (RRF) corpus index (`src/ai/ragEngine.ts`) paired with 5 deterministic TypeScript analytical tools (`src/ai/agentTools.ts`) and a stateless (`store: false`) Gemini Interactions API SSE orchestrator (`src/ai/orchestrator.ts`)—guaranteeing sub-5ms retrieval, strict zero-SQL compliance, and Cloud Run portability.

### Key Deliverables Implemented
- **Hybrid BM25 + Semantic RRF RAG Corpus (`src/ai/ragEngine.ts`)**: Indexes 68+ verifiable chunks across all 6 AP policies (split into overview + incentives/eligibility), 26 district analytical baselines, 13 historical livestock census records (2007 vs 2019), 13 reorganisation boundary crosswalks, and 4 methodology/governance specifications with domain synonym expansion and Reciprocal Rank Fusion scoring.
- **5 Deterministic Zod-Validated Analytical Tools (`src/ai/agentTools.ts`)**: Exposes `search_knowledge_base`, `query_district_analytics`, `compute_gis_catchment` (WGS84 Haversine), `run_investment_dcf` (FCFF NPV/IRR/DSCR), and `run_ml_and_forecast_diagnostic` (Phase 4 ETS walk-forward + Permutation SHAP + Isolation Forest) in Interactions API function-calling schema.
- **Stateless Streaming Orchestrator & Citation/Numeric Verifier (`src/ai/orchestrator.ts`, `server.ts`)**: Adds `GET /api/v1/rag/search` and `POST /api/v1/ai/chat/stream` (`text/event-stream` SSE) with multi-turn replay (`store: false`), up to 3 deterministic tool-execution rounds, client-disconnect abort handling, rate limiting, and post-generation `POL-*` / `DS-*` + numeric grounding verification.
- **Upgraded Policy & AI Research Workspace (`src/components/PolicyAiResearchModule.tsx`, `src/types/economic.ts`)**: Live streaming multi-turn chat thread with Stop/Cancel (`AbortController`), Reset Thread, live tool-execution traces, grounding verification badge, clickable expandable RAG source excerpts, and a `Policy Relevance (6)` / `Hybrid RAG Search` knowledge explorer toggle.

---

## Phase 6 — Real-Time Events, Power BI Semantic Layer, PDF/XLSX Export & Production DevOps (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/phase6ExportJobs.test.ts`), `tsc --noEmit`, and production Vite build.  
**Architecture Note:** Implemented with zero PostgreSQL and zero external Redis broker dependencies—leveraging Node.js server-authoritative async compute workers with SSE live broadcasting, zero-SQL Power BI Star Schema REST/CSV/Power Query M feeds, server-side `PDFKit` + `ExcelJS` formatted exports, Prometheus `/api/v1/metrics`, multi-stage Docker containerization, and Firebase Firestore backup runbooks.

### Key Deliverables Implemented
- **Server-Authoritative Async Compute Queue & Live SSE Stream (`src/jobs/jobManager.ts`, `server.ts`, `src/components/ExecutiveDashboard.tsx`)**: Executes chunked 4,000–10,000 trial Monte Carlo batches, full Phase 4 ML pipeline retrains, and SHA-256 Power BI snapshot refreshes with concurrency caps, `GET/POST /api/v1/jobs`, and `GET /api/v1/events/stream` SSE broadcasting with idempotent UI reconciliation.
- **Power BI Semantic Layer & Live Feeds (`src/bi/semanticExport.ts`, `server.ts`, `src/components/ExecutiveDashboard.tsx`)**: Read-only `GET /api/v1/bi/semantic-model`, allowlisted `GET /api/v1/bi/tables/:tableName` (JSON & formula-injection-safe CSV), and downloadable `GET /api/v1/bi/powerbi-template.m` Power Query M + DAX script with SHA-256 dataset headers.
- **Formatted PDF & Multi-Sheet Excel Exports (`src/bi/semanticExport.ts`, `server.ts`, `src/App.tsx`)**: `GET /api/v1/export/brief.pdf` (`PDFKit` formatted brief with KPI grid, 6-dimension DEI scorecard bars, Phase 4 ETS 5-year forecast table, applicable policies, and provenance hash) and `GET /api/v1/export/workbook.xlsx` (`ExcelJS` 5-sheet styled workbook with Executive Summary, District Metrics, Power BI Fact Economy, Historical 13-District Livestock, and Governance Provenance).
- **Production DevOps & Observability (`Dockerfile`, `docker-compose.yml`, `docs/operations/PRODUCTION_RUNBOOK.md`, `GET /api/v1/metrics`)**: Multi-stage non-root Node 22 Alpine container, Prometheus text metrics endpoint, Cloud Run deployment commands, and Firebase Firestore backup/restore procedures.

---

## Phase 7 — Multi-District Head-to-Head Comparison Studio & Official DES CSV Importer (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest tests (`tests/datasetImporter.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Multi-District Head-to-Head Comparison Studio (`src/components/DistrictComparisonModule.tsx`)**: Benchmarks 2–4 AP districts across 6-Dimension DEI Radar charts, 2019–2047 baseline Digital Twin overlays, nearest WGS84 port/SEZ/airport Haversine distances, top 3 Phase 4 Permutation SHAP drivers, and formula-safe CSV export.
- **Official DES 26-District CSV Validator & Bulk Firestore Publisher (`src/utils/datasetImporter.ts`, `src/components/EnterpriseBiExportModule.tsx`)**: Downloads a 26-district formula-safe CSV template, validates uploaded official releases against `firestore.rules` bounds (`NDDP <= GDDP`, `99–101%` GVA sum, 2 MB cap, duplicate checks), computes Web Crypto SHA-256 manifests, and bulk-publishes Admin verified overrides to Firebase Firestore.

---

## Phase 8 — Statewide KKT Capital Allocation & Pareto Frontier Optimizer + Global Command Palette (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/budgetOptimizer.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Exact Continuous Concave KKT Capital Optimizer (`src/utils/budgetOptimizer.ts`)**: Allocates ₹5,000 Cr–₹1,00,000 Cr across all 26 AP districts using bisection KKT water-filling optimality (`α = 0.68` diminishing returns), computes population-weighted PCI Gini compression, generates a 21-point Equity–Efficiency Pareto Frontier, supports cabinet district earmark locks, and exports formula-safe CSV plans.
- **Validated Optimizer API & 6th AI Research Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/optimize/budget` and registers `optimize_state_budget` as the 6th deterministic tool in the Gemini Interactions API research orchestrator.
- **Capital Allocation Studio & Global Command Palette (`src/components/CapitalOptimizerModule.tsx`, `src/components/CommandPalette.tsx`, `src/App.tsx`)**: Adds the interactive **Capital Optimizer** workspace under *Simulation & Finance* plus a keyboard-first `⌘K / Ctrl+K` **Command Palette** for instant cross-workspace, district, policy, and export navigation.

---

## Phase 9 — Macro-Shock & Spatial Contagion Stress Lab + Shareable URL Deep-Links (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/stressTestEngine.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Spatial Leontief-Contagion Stress Engine (`src/utils/stressTestEngine.ts`)**: Models 4 calibrated Andhra Pradesh macro-shock scenarios (Bay of Bengal Cyclone, Rayalaseema Monsoon Deficit, Global Trade & Freight Shock, Energy & Input Inflation) plus custom shocks, propagating 2-hop supply-chain contagion over the row-normalized 26-district adjacency graph (`(ρW + ρ²W²)`) with resilience buffers, recovery horizons, fiscal relief estimates, and formula-safe CSV export.
- **Validated Stress-Test API & 7th AI Research Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/stress-test` and registers `run_macro_stress_test` as the 7th deterministic tool in the Gemini Interactions API research orchestrator.
- **Shock Stress Lab & Shareable URL Deep-Links (`src/components/ShockStressLabModule.tsx`, `src/components/CommandPalette.tsx`, `src/App.tsx`)**: Adds the interactive **Shock Stress Lab** workspace under *Simulation & Finance* and allowlisted `?module=&district=` URL state synchronization with one-click shareable view link copying.

---

## Phase 10 — Multi-Page Statewide Executive Cabinet Dossier PDF Composer & Boardroom Presentation Mode (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/cabinetDossier.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Multi-Page Statewide Executive Cabinet Dossier PDF Generator (`src/bi/semanticExport.ts`, `server.ts`)**: Generates a SHA-256 stamped 3-to-4 page `PDFKit` executive briefing via Zod-validated `POST /api/v1/export/cabinet-dossier.pdf`, combining all 26-district macro aggregates, the Phase 8 KKT Statewide Capital Allocation Plan, the Phase 9 Spatial Macro-Shock Stress Test, and an optional Spotlight District ETS Forecast & Policy deep-dive.
- **Interactive Dossier Composer & Boardroom Presentation Mode (`src/components/EnterpriseBiExportModule.tsx`, `src/components/CommandPalette.tsx`, `src/App.tsx`)**: Embeds a live KPI pre-flight Dossier Composer inside **BI, Exports & Batch** and adds full-width **Boardroom Presentation Mode** (`Maximize2`/`Esc` & `⌘K` Command Palette) for clean executive projection.

---

## Phase 11 — AP Policy Incentive ROI & Industrial Corridor Site-Selection Studio (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/policyIncentiveEngine.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Quantitative AP Policy 4.0 Incentive & Corridor Engine (`src/utils/policyIncentiveEngine.ts`)**: Evaluates all 6 active Government of Andhra Pradesh policies (`POL-IND-2024`, `POL-FP-2024`, `POL-CE-2024`, `POL-MAR-2024`, `POL-IT-2024`, `POL-MSME-2024`) with cumulative stacking caps, computes pre- vs. post-incentive Unlevered FCFF NPV/IRR/DSCR uplift and 10-year AP State Treasury Fiscal BCR, classifies all 26 districts into 5 strategic industrial corridors (`VCIC`, `CBIC`, `HBIC & Rayalaseema Clean Energy`, `Coastal Delta & Ports`, `Eastern Ghats Tribal & Agro`), and exports formula-safe CSV site matrices.
- **Validated Policy ROI API & 8th AI Research Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/policy/incentive-roi` and registers `evaluate_policy_incentives` as the 8th deterministic tool in the Gemini Interactions API research orchestrator.
- **Policy ROI & Corridors Workspace (`src/components/PolicyIncentiveLabModule.tsx`, `src/App.tsx`, `src/types/economic.ts`)**: Adds the interactive **Policy ROI & Corridors** studio under *Governance & AI* (balancing the sidebar 4/4/4) with live Pre- vs. Post-IRR charts, itemized `POL-*` subsidy schedules, 5-corridor anchor benchmarks, searchable 26-district rankings, `⌘K` Command Palette navigation, and `?module=policy-roi` deep-links.

---

## Phase 12 — Swarna Andhra @ 2047 Statewide Macroeconomic Convergence & Structural Transformation Simulator (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/vision2047Engine.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Bottom-Up 26-District Swarna Andhra @ 2047 Engine (`src/utils/vision2047Engine.ts`)**: Simulates all 26 AP districts simultaneously across 2025–2047 under 4 macroeconomic pathways with Solow β-convergence catch-up, sectoral structural transformation (Agriculture/Industry/Services), INR Lakh Crore & USD Trillion milestone crossing years (`$1T`/`$2T`), population-weighted inter-district PCI Gini compression, required-vs-implied CAGR gap diagnostics, and formula-safe CSV export.
- **Validated Statewide Vision 2047 API & 9th AI Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/vision2047/statewide` and registers `simulate_swarna_andhra_2047` as the 9th deterministic tool in the Gemini Interactions API research orchestrator.
- **Statewide Vision 2047 View in Digital Twin (`src/components/SwarnaAndhra2047Panel.tsx`, `src/components/DigitalTwinModule.tsx`)**: Adds a clean segmented mode switch inside **2047 Digital Twin** between **District Twin & ETS** and **Swarna Andhra @ 2047 (Statewide)**, featuring interactive pathway & policy-lever sliders, stacked sectoral GVA transformation charts, regional PCI convergence curves, and click-to-drill-down 26-district rankings.

---

## Phase 13 — Multi-District Investment Portfolio Optimizer (Markowitz Frontier & Cholesky CVaR-95%) (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/portfolioOptimizer.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Markowitz Mean-Variance & Cholesky CVaR Engine (`src/utils/portfolioOptimizer.ts`)**: Constructs a positive-definite spatial-sectoral covariance matrix across 8 flagship Andhra Pradesh corridor deals, solves bounded-simplex Max-Sharpe, Min-Variance, Risk-Parity, and Balanced Corridor portfolios along a 19-point Efficient Frontier, integrates Phase 11 AP Policy 4.0 IRR uplift, runs deterministic 2,000-trial Cholesky Monte Carlo simulations for 95% VaR and Expected Shortfall (CVaR), and exports formula-safe CSV tear-sheets.
- **Validated Portfolio API & 10th AI Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/portfolio/optimize` and registers `optimize_investment_portfolio` as the 10th deterministic analytical tool in the Gemini Interactions API research orchestrator.
- **Multi-District Portfolio Studio in Investment Workspace (`src/components/PortfolioFrontierPanel.tsx`, `src/components/InvestmentMonteCarloModule.tsx`)**: Adds a clean segmented switch inside **Investment & Monte Carlo** between **Single-Deal DCF & MC** and **Multi-District Portfolio (CVaR)** with interactive deal-slate toggles, Efficient Frontier & Cholesky return distribution charts, and click-to-inspect single-deal drill-down.

---

## Phase 14 — Multimodal Freight Gravity, Port-Hinterland Catchment & Dijkstra Logistics Network Optimizer (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/logisticsNetwork.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Dijkstra Shortest-Path & Huff Spatial Gravity Engine (`src/utils/logisticsNetworkEngine.ts`)**: Solves exact shortest-path corridor routing over Andhra Pradesh's 26-district contiguity graph and 4 major maritime gateways (Visakhapatnam, Kakinada, Machilipatnam, Krishnapatnam), evaluates Highway Trucking vs. Intermodal Rail vs. Coastal Hybrid landed tariff, transit time, and Scope-3 CO2 across 4 commodity classes and 5 corridor upgrade/congestion scenarios, and exports formula-safe CSV matrices.
- **Validated Freight Logistics API & 11th AI Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/logistics/optimize` and registers `optimize_freight_logistics` as the 11th deterministic analytical tool in the Gemini Interactions API research orchestrator.
- **Freight Gravity & Port Network Studio in GIS Workspace (`src/components/LogisticsNetworkPanel.tsx`, `src/components/GisSpatialModule.tsx`)**: Adds a clean segmented switch inside **GIS & Spatial Map** between **Spatial Choropleth & Buffers** and **Freight Gravity & Port Network**, featuring interactive corridor scenario cards, port congestion toggles, clickable Dijkstra route breadcrumbs, 4-port Huff hinterland share charts, intermodal cost-vs-carbon comparisons, and a searchable 26-district table.

---

## Phase 15 — Dairy Value-Chain, Cold-Chain Processing & 13→26 Mandal-Weighted Livestock Reallocation Simulator (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/dairyValueChain.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Mass-Conserving 13→26 Livestock Crosswalk & Dairy Value-Chain Engine (`src/utils/dairyValueChainEngine.ts`)**: Disaggregates historical 13-district cattle and buffalo counts across all 26 reorganised AP districts with 100.00% exact headcount conservation (`Δ = 0`) under both Mandal-Weighted and Agri-Area-Weighted crosswalks, models 2025–2035 milk output (MMT / LLPD), Bulk Milk Cooler (BMC) chilling deficits, `POL-FP-2024` 30% capital subsidies, spoilage prevention, farmer household income uplift, and climate-smart biogas CO2e abatement, and exports formula-safe CSV matrices.
- **Validated Dairy Value-Chain API & 12th AI Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/dairy/simulate` and registers `simulate_dairy_value_chain` as the 12th deterministic analytical tool in the Gemini Interactions API research orchestrator.
- **Dairy Value-Chain Simulator in Livestock Workspace (`src/components/DairyValueChainPanel.tsx`, `src/components/LivestockCrosswalkModule.tsx`, `src/App.tsx`)**: Adds a clean segmented switch inside **Livestock & Crosswalk** between **Census (13) & Crosswalk** and **Dairy Value-Chain (26)**, featuring 4 strategy presets, 5 interactive policy sliders, 2025–2035 stacked GVA + milk output trajectory charts, top-10 cold-chain plant siting priority charts, and a searchable 26-district investment matrix.

---

## Phase 16 — State Fiscal Buoyancy, 26-District Own-Tax Revenue Forecaster & FRBM Debt-Sustainability Simulator (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/fiscalSustainability.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **Bottom-Up 26-District Own-Tax & FRBM Debt Engine (`src/utils/fiscalSustainabilityEngine.ts`)**: Models district-level SGST/Commercial Tax, Stamp Duty, Excise/MV Tax, and Port/Mineral Non-Tax Royalties across all 26 AP districts, simulates 2025–2035 FRBM Debt/GSDP trajectories under SDL borrowing costs (`r`) vs. nominal GSDP growth (`g`) with capex crowding-in feedback and 3.5% FRBM fiscal deficit compliance tracking, computes FRBM-safe annual capital expenditure headroom, and exports formula-safe CSV fiscal matrices.
- **Validated Fiscal API & 13th AI Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/fiscal/sustainability` and registers `simulate_state_fiscal_frbm` as the 13th deterministic analytical tool in the Gemini Interactions API research orchestrator.
- **Fiscal Buoyancy & FRBM Studio in Capital Optimizer (`src/components/FiscalSustainabilityPanel.tsx`, `src/components/CapitalOptimizerModule.tsx`)**: Adds a clean segmented switch inside **Capital Optimizer** between **KKT Budget Allocator** and **Fiscal Buoyancy & FRBM**, featuring 4 fiscal presets, 5 macro/fiscal sliders, a closed-loop **Apply Safe Capex Headroom to KKT Allocator** handoff, FRBM Debt/GSDP glidepath & Revenue-vs-Capex charts, and a searchable 26-district own-tax ledger.

---

## Phase 17 — Clean Energy Grid, Pumped-Hydro Storage & Green Hydrogen Transition Optimizer (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/cleanEnergyGrid.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **AP Clean Energy Policy 4.0 & 26-District Grid Engine (`src/utils/cleanEnergyGridEngine.ts`)**: Models 2025–2035 statewide renewable vs. thermal dispatch (TWh), grid curtailment reduction via Rayalaseema pumped-hydro storage (PSP) and evacuation capex, HT industrial tariff compression, Green Hydrogen LCOH (`$/kg`), Kakinada–Vizag Green Ammonia exports (MMTPA & INR Cr), CBAM carbon border savings, `POL-CE-2024` policy waiver values, capacity-conserving 26-district allocations, and formula-safe CSV export.
- **Validated Clean Energy API & 14th AI Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/energy/grid-transition` and registers `simulate_clean_energy_grid` as the 14th deterministic analytical tool in the Gemini Interactions API research orchestrator.
- **Clean Energy & Green H2 Studio in Stress Lab (`src/components/CleanEnergyGridPanel.tsx`, `src/components/ShockStressLabModule.tsx`)**: Adds a clean segmented switch inside **Shock Stress Lab** between **Macro-Shock Stress** and **Clean Energy & Green H2**, featuring 4 transition presets, 5 policy/infrastructure sliders, a closed-loop **Apply Energy-Shock Shield to Stress Lab** handoff that dampens energy-inflation shocks, dispatch-mix & anchor-district charts, and a searchable 26-district clean energy ledger.

---

## Phase 18 — Human Capital, Skill-Demand Matching & Industrial Workforce Dividend Optimizer (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/workforceDividend.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **26-District Workforce & Demographic Dividend Engine (`src/utils/workforceDividendEngine.ts`)**: Models 2025–2035 female workforce participation (LFPR), STEM graduate retention, APSSDC ITI/polytechnic upskilling pipelines, Tier-1 metro wage cost arbitrage, cumulative formal sector job creation, labor productivity deepening, skilling Treasury Fiscal ROI, 26-district talent readiness & sector matching, and formula-safe CSV export.
- **Validated Workforce API & 15th AI Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/workforce/dividend` and registers `simulate_workforce_skill_dividend` as the 15th deterministic analytical tool in the Gemini Interactions API research orchestrator.
- **Workforce & Skill Dividend Studio in Policy ROI Workspace (`src/components/WorkforceDividendPanel.tsx`, `src/components/PolicyIncentiveLabModule.tsx`)**: Adds a clean segmented switch inside **Policy ROI & Corridors** between **Incentive ROI & Corridors** and **Workforce & Skill Dividend**, featuring 4 strategy presets, 5 human-capital sliders, a closed-loop **Run Policy ROI in Talent-Matched District** handoff, job-creation & STEM/ITI pipeline charts, and a searchable 26-district talent ledger.

---

## Phase 19 — River-Basin Irrigation, Polavaram–Godavari–Krishna–Penna Interlinking & Crop Diversification Optimizer (Completed — Zero PostgreSQL)

**Status:** Completed and verified via automated Vitest + Supertest tests (`tests/waterIrrigation.test.ts`), `tsc --noEmit`, and production Vite build.

### Key Deliverables Implemented
- **4-River-Basin Water & Crop Diversification Engine (`src/utils/waterIrrigationEngine.ts`)**: Models 2025–2035 Polavaram storage commissioning, Godavari–Krishna–Penna southward floodwater diversion (TMCft), micro-irrigation drip/sprinkler savings, groundwater extraction stage safety vs. 70% semi-critical threshold, monsoon anomaly stress (-30% to +15%), high-value horticulture crop diversification, net farm income per hectare, 26-district basin allocations, and formula-safe CSV export.
- **Validated Water Basin API & 16th AI Agent Tool (`server.ts`, `src/ai/agentTools.ts`)**: Exposes Zod-validated, rate-limited `POST /api/v1/water/irrigation` and registers `simulate_water_irrigation_basin` as the 16th deterministic analytical tool in the Gemini Interactions API research orchestrator.
- **Water, Irrigation & Crops Studio in District Comparator (`src/components/WaterIrrigationPanel.tsx`, `src/components/DistrictComparisonModule.tsx`)**: Adds a clean segmented switch inside **District Comparator** between **Head-to-Head Comparator** and **Water, Irrigation & Crops**, featuring 4 basin presets, 5 hydrological/crop sliders, a closed-loop **Compare Top 4 Basin Gainers** handoff, Agri-GVA & groundwater safety charts, 4-basin breakdown, and a searchable 26-district ledger.









