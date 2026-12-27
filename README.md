# AP Economic Intelligence AI

**AI-Assisted District-Wise Economic Development Analysis, Geospatial Intelligence, Executive BI, Trained ML/XAI, Hybrid RAG, Quantitative Optimization, and Investment Scenario Modelling Platform for Andhra Pradesh.**

This repository implements the full-stack production platform for **AP Economic Intelligence AI** across **all 6 engineering phases (Zero PostgreSQL)**, covering all **26 current districts of Andhra Pradesh**, the **13 original districts historical Livestock Census (2007 vs 2019)**, and the **13-to-26 district reorganisation boundary crosswalk**.

---

## Table of Contents

1. [Phased Architecture (Phases 1–6 · Zero PostgreSQL)](#1-phased-architecture-phases-16--zero-postgresql)
2. [Technology Stack](#2-technology-stack)
3. [Interactive Modules & Analytical Panels (12 Workspaces)](#3-interactive-modules--analytical-panels-12-workspaces)
4. [Quantitative Engines, ML & Hybrid RAG Architecture](#4-quantitative-engines-ml--hybrid-rag-architecture)
5. [Backend REST & SSE API Reference (`server.ts`)](#5-backend-rest--sse-api-reference-serverts)
6. [Security, Governance & Firebase Architecture](#6-security-governance--firebase-architecture)
7. [Repository Structure](#7-repository-structure)
8. [Getting Started & Environment Setup](#8-getting-started--environment-setup)
9. [Testing, CI/CD & Production Deployment](#9-testing-cicd--production-deployment)

---

## 1. Phased Architecture (Phases 1–6 · Zero PostgreSQL)

| Phase | Milestone | Implemented Capabilities |
| :---: | :--- | :--- |
| **Phase 1** | Repository Audit & Readiness | Complete codebase audit, mathematical review, data quality report, and 6-phase engineering roadmap (`docs/audit/`) |
| **Phase 2** | Security, Math Fixes & CI | `helmet`, CORS allowlist, `express-rate-limit`, Zod payload validation, Digital Twin PCI continuity fix, Unlevered FCFF/DSCR separation, lazy-loaded code splitting, Vitest + Supertest CI |
| **Phase 3** | Firebase Cloud Layer & Leaflet GIS | Firebase Firestore + Google Auth RBAC (`Admin` / `Analyst`), hardened `firestore.rules`, SHA-256 provenance console, Admin verified district overrides, cloud-synced scenarios & risk reviews, interactive Leaflet `EPSG:4326` GIS with Haversine geodesic buffers |
| **Phase 4** | Trained ML, SHAP, ETS & Spatial GCN | Pure-TypeScript leak-free ML suite (`src/ml/`): Stratified K-Fold Random Forest & Softmax GBDT, exact Jacobi covariance PCA + K-Means++, 48-permutation Game-Theoretic SHAP, Liu-Ting-Zhou Isolation Forest, Holt Damped-Trend ETS walk-forward backtesting, and 2-layer Spatial GCN vs Non-Spatial MLP |
| **Phase 5** | Hybrid RAG, Agentic Tools & SSE | Zero-SQL Hybrid BM25 + Dense Semantic RRF corpus index (`src/ai/ragEngine.ts`), 5 Zod-validated deterministic analytical tools (`src/ai/agentTools.ts`), stateless (`store: false`) multi-turn Gemini Interactions API SSE orchestrator (`src/ai/orchestrator.ts`), and post-generation policy ID + numeric grounding audit |
| **Phase 6** | Real-Time Jobs, Power BI, PDF/XLSX & DevOps | Server-authoritative Async Compute Queue (`src/jobs/jobManager.ts`) + live `/api/v1/events/stream` SSE broadcast, zero-SQL Power BI Star Schema JSON/CSV/Power Query M feeds (`src/bi/semanticExport.ts`), formatted `PDFKit` briefs & cabinet dossiers, 5-sheet `ExcelJS` workbooks, Prometheus `/api/v1/metrics`, non-root multi-stage `Dockerfile`, `docker-compose.yml`, and Cloud Run / Firestore backup runbook |

---

## 2. Technology Stack

| Layer | Technologies Implemented |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4 (Light & Dark Mode), Lazy-Loaded Workspaces, `CommandPalette` |
| **Visualisation & GIS** | Recharts (Bar, Stacked Bar, Range Fan Charts, Area, Scatter/PCA, Histograms), Leaflet `EPSG:4326` Interactive GeoJSON Map + Schematic Contiguity View |
| **Cloud Persistence & Auth** | Firebase Firestore + Firebase Authentication (Google Sign-In RBAC) with hardened `firestore.rules` (Zero PostgreSQL) |
| **Backend Server** | Node.js 22, Express 4 (`server.ts`), `helmet`, `cors`, `express-rate-limit`, `zod` |
| **ML, RAG & AI Engine** | Pure-TypeScript ML (`src/ml/`), Hybrid BM25 + Semantic RRF RAG (`src/ai/ragEngine.ts`), 5 Deterministic Tools (`src/ai/agentTools.ts`), Server-side `@google/genai` Interactions API (`store: false`, streaming SSE) |
| **BI & Enterprise Exports** | `PDFKit` formatted District Briefs & Cabinet Dossiers (`.pdf`), `ExcelJS` 5-sheet Workbooks (`.xlsx`), Power BI Star Schema REST/CSV feeds & Power Query `.m` template |
| **Testing & DevOps** | Vitest + Supertest (20 test files, 103 automated tests), GitHub Actions CI (`.github/workflows/ci.yml`), Multi-stage `Dockerfile`, `docker-compose.yml`, Prometheus `/api/v1/metrics` |

---

## 3. Interactive Modules & Analytical Panels (12 Workspaces)

### Intelligence Core
1. **Executive Power BI (`src/components/ExecutiveDashboard.tsx`)** — Macro region slicers (`North Andhra`, `Coastal Andhra`, `Rayalaseema`), Current vs Constant (2011–12) pricing, interactive 6-slider DEI sensitivity controls, Power BI Semantic Layer (`DAX`, `Live Feeds`, `Schema`), server-authoritative Async Compute Queue, and 26-district sortable matrix with CSV and `.xlsx` export.
2. **District Comparator (`src/components/DistrictComparisonModule.tsx`)** — Head-to-head multi-district comparison studio across GDDP, per-capita income, sectoral shares, DEI sub-indices, and structural indicators.
3. **GIS & Spatial Map (`src/components/GisSpatialModule.tsx`)** — Interactive Leaflet `EPSG:4326` district choropleth & centroids, 9 real-coordinate AP ports/airports/SEZs, true WGS84 Haversine kilometer buffer catchments, runtime `.geojson` boundary upload override, live Global Moran's I, and schematic contiguity view toggle.
4. **Livestock & Crosswalk (`src/components/LivestockCrosswalkModule.tsx`)** — Historical 2007 vs 2019 Cattle & Buffalo census strictly preserving the original 13-district geography (non-disaggregation discipline), 12-year CAGR, density per km², and the 13-to-26 reorganisation crosswalk.

### Simulation & Finance
5. **2047 Digital Twin (`src/components/DigitalTwinModule.tsx`)** — What-If scenario levers, 2019–2047 GDDP/PCI trajectories with smooth PCI continuity and prediction intervals, Firestore cloud-synced scenario snapshots, Phase 4 **Holt Damped-Trend ETS Walk-Forward Backtest & Forecast**, plus **Swarna Andhra 2047** (`SwarnaAndhra2047Panel.tsx`), **Clean Energy Grid** (`CleanEnergyGridPanel.tsx`), and **Workforce Dividend** (`WorkforceDividendPanel.tsx`) panels.
6. **Investment & Monte Carlo (`src/components/InvestmentMonteCarloModule.tsx`)** — 8-sector Investment Opportunity Score matrix, Unlevered FCFF DCF calculator (NPV, Project IRR, Payback, Operating Margin, after-tax DSCR), seeded 1,000-trial Monte Carlo NPV distribution histogram, normalized ±15% Tornado sensitivity chart, and **Dairy Value Chain** (`DairyValueChainPanel.tsx`) simulator.
7. **Capital Optimizer (`src/components/CapitalOptimizerModule.tsx`)** — Statewide capital allocation & Pareto frontier (`PortfolioFrontierPanel.tsx`), multi-objective budget optimizer (`src/utils/budgetOptimizer.ts`), and **Fiscal Sustainability** (`FiscalSustainabilityPanel.tsx`) analysis.
8. **Shock Stress Lab (`src/components/ShockStressLabModule.tsx`)** — Macro-shock & spatial resilience stress testing (`src/utils/stressTestEngine.ts`) and **Logistics Network** (`LogisticsNetworkPanel.tsx`) corridor optimization.

### Governance & AI
9. **ML Lab, SHAP & Risk (`src/components/MlXaiRiskModule.tsx`)** — 4-tab trained ML lab (Stratified K-Fold Random Forest & Softmax GBDT with Confusion Matrix, Exact Jacobi PCA + K-Means++ Silhouette/Davies-Bouldin, 48-Permutation Game-Theoretic SHAP waterfall, Liu-Ting-Zhou Isolation Forest + 2-Layer Spatial GCN vs Non-Spatial MLP benchmark) integrated with Firestore Risk Reviews.
10. **Policy & AI Research (`src/components/PolicyAiResearchModule.tsx`)** — Live SSE multi-turn streaming research assistant with Stop/Cancel control, deterministic tool-execution traces, clickable verified RAG excerpts, citation/numeric grounding audit badge, Hybrid RAG Corpus Search explorer, Automated Report Studio, SHA-256 dataset provenance uploads, and Admin verified district overrides.
11. **Policy ROI & Corridors (`src/components/PolicyIncentiveLabModule.tsx`)** — Policy incentive ROI modelling & industrial corridor simulation (`src/utils/policyIncentiveEngine.ts`).
12. **BI, Exports & Batch (`src/components/EnterpriseBiExportModule.tsx`)** — Enterprise BI semantic feeds, PDF/XLSX export controls, Cabinet Dossier generator, and live server-authoritative compute batch console.

---

## 4. Quantitative Engines, ML & Hybrid RAG Architecture

- **Pure-TypeScript ML Suite (`src/ml/`)**:
  - `mlCore.ts` — Shared matrix, standardization, stratified splitting, and evaluation utilities.
  - `classificationShap.ts` — Stratified K-Fold Random Forest, Softmax GBDT, and 48-permutation Game-Theoretic SHAP attribution.
  - `pcaKmeans.ts` — Exact Jacobi covariance eigendecomposition PCA and K-Means++ clustering with Silhouette & Davies-Bouldin metrics.
  - `anomalyGnnForecast.ts` — Liu-Ting-Zhou Isolation Forest, Holt Damped-Trend ETS walk-forward backtesting, and 2-Layer Spatial GCN vs Non-Spatial MLP benchmark.
- **Hybrid RAG & Agentic AI (`src/ai/`)**:
  - `ragEngine.ts` — Zero-SQL Hybrid BM25 + dense semantic Reciprocal Rank Fusion (RRF) corpus index.
  - `agentTools.ts` — 5 Zod-validated deterministic analytical tools exposed to the AI orchestrator.
  - `orchestrator.ts` — Stateless (`store: false`) multi-turn Gemini Interactions API SSE orchestrator with post-generation policy ID + numeric grounding audit.
- **Domain Simulation & Optimization Engines (`src/utils/`)**:
  - `analytics.ts`, `budgetOptimizer.ts`, `portfolioOptimizer.ts`, `stressTestEngine.ts`, `policyIncentiveEngine.ts`, `vision2047Engine.ts`, `logisticsNetworkEngine.ts`, `dairyValueChainEngine.ts`, `fiscalSustainabilityEngine.ts`, `cleanEnergyGridEngine.ts`, `workforceDividendEngine.ts`, `datasetImporter.ts`.

---

## 5. Backend REST & SSE API Reference (`server.ts`)

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/v1/health` | `GET` | Service health check, district count, and UTC timestamp |
| `/api/v1/districts` | `GET` | Computed 26-district analytical profiles |
| `/api/v1/ml/pipeline` | `GET` | Full Phase 4 trained ML pipeline (`?k=3..6&folds=3..5&seed=1..99999`) |
| `/api/v1/ml/forecast/:districtId` | `GET` | Holt Damped-Trend ETS walk-forward forecast (`?horizon=3..10`) |
| `/api/v1/rag/search` | `GET` | Hybrid BM25 + Semantic RRF search (`?q=...&sourceType=...&topK=1..10`) |
| `/api/v1/ai/chat/stream` | `POST` | Stateless multi-turn agentic SSE stream with 5 deterministic tools & grounding audit |
| `/api/v1/ai/research` | `POST` | Single-turn grounded Gemini synthesis with strict policy citations |
| `/api/v1/ai/report` | `POST` | Structured Markdown executive report generator (strict 4-type allowlist) |
| `/api/v1/bi/semantic-model` | `GET` | Complete 5-table Power BI Star Schema JSON + DAX + SHA-256 checksum |
| `/api/v1/bi/tables/:tableName` | `GET` | Allowlisted Power BI table feed (`?format=json\|csv`, CSV formula-safe) |
| `/api/v1/bi/powerbi-template.m` | `GET` | Downloadable Power BI Desktop Power Query (M) + DAX script |
| `/api/v1/export/brief.pdf` | `GET` | Formatted `PDFKit` District Executive Brief (`?districtId=...`) with SHA-256 header |
| `/api/v1/export/cabinet-dossier.pdf` | `POST` | Formatted `PDFKit` multi-section Cabinet Dossier PDF export |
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

## 6. Security, Governance & Firebase Architecture

- **HTTP & API Hardening (`server.ts`)**: `helmet` security headers, explicit CORS origin allowlist, `express-rate-limit` throttling on AI/API routes, strict `zod` request validation, sanitized error responses, and AI request timeouts.
- **Firebase RBAC & Firestore Rules (`firestore.rules`, `firebase-blueprint.json`, `src/contexts/FirebaseContext.tsx`, `src/services/firestoreService.ts`)**: Google Sign-In authentication with `Admin` and `Analyst` role separation, schema-enforced Firestore rules, Admin-only verified district overrides, and SHA-256 dataset provenance tracking.
- **Security & Audit Documentation**: See `security_spec.md` and `docs/audit/` (`SECURITY_AUDIT.md`, `ECONOMIC_FORMULA_AUDIT.md`, `DATA_QUALITY_AUDIT.md`, `GIS_VALIDATION_REPORT.md`, `AI_INTEGRATION_AUDIT.md`, and more).

---

## 7. Repository Structure

```text
VIJAYAAP/
├── .github/workflows/ci.yml      # GitHub Actions CI (install, lint, test, build)
├── docs/
│   ├── audit/                    # Phase 1–6 audit, math, GIS, security & traceability docs
│   └── operations/               # Production Cloud Run & Firestore backup runbook
├── public/                       # Static assets
├── src/
│   ├── ai/                       # Hybrid BM25+RRF RAG, deterministic tools & SSE orchestrator
│   ├── bi/                       # Power BI Star Schema semantic model & M/DAX exporter
│   ├── components/               # 12 workspace modules & specialized analytical panels
│   ├── contexts/                 # Firebase Auth & RBAC context
│   ├── data/                     # 26-district dataset, GeoJSON boundaries & supplemental data
│   ├── jobs/                     # Server-authoritative async compute job queue
│   ├── lib/                      # Firebase client initialization
│   ├── ml/                       # Pure-TS ML (RF, GBDT, SHAP, PCA, K-Means++, ETS, GCN, IF)
│   ├── services/                 # Firestore persistence service
│   ├── types/                    # Shared TypeScript interfaces
│   ├── utils/                    # Quantitative finance, optimization, stress & sector engines
│   ├── App.tsx                   # Lazy-loaded 12-module shell + Command Palette
│   └── main.tsx                  # React 19 entry point
├── tests/                        # 20 Vitest + Supertest suites (103 automated tests)
├── server.ts                     # Express 4 REST + SSE + PDFKit + ExcelJS + Prometheus server
├── firestore.rules               # Hardened Firebase Firestore security rules
├── firebase-blueprint.json       # Firestore data model & schema blueprint
├── Dockerfile                    # Multi-stage non-root Node 22 Alpine container
├── docker-compose.yml            # Local/production container orchestration
└── package.json                  # Scripts & dependencies
```

---

## 8. Getting Started & Environment Setup

### Prerequisites
- **Node.js 22+** and **npm**

### Environment Variables
Copy `.env.example` to `.env` and configure:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

> Firebase client configuration is stored in `firebase-applet-config.json`.

### Local Development

```bash
# Install dependencies
npm install

# Start full-stack dev server (Express + Vite middleware on port 3000)
npm run dev
```

---

## 9. Testing, CI/CD & Production Deployment

### Scripts

```bash
# TypeScript strict type-check
npm run lint

# Run all 20 test files (103 automated tests via Vitest + Supertest)
npm test

# Run tests with V8 coverage
npm run test:coverage

# Build production frontend bundle
npm run build
```

### Continuous Integration
Every push and pull request to `main` runs `.github/workflows/ci.yml` on `ubuntu-latest` (Node.js 22):
1. `npm install`
2. `npm run lint`
3. `npm test`
4. `npm run build`

### Docker & Cloud Deployment

```bash
# Build and start production container on port 3000
docker compose up --build -d
```

See `docs/operations/PRODUCTION_RUNBOOK.md` for Google Cloud Run deployment, Prometheus scraping (`/api/v1/metrics`), and scheduled Firebase Firestore backup/restore procedures.
