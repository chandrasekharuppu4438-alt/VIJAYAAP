# AP Economic Intelligence AI

**AI-Assisted District-Wise Economic Development Analysis, Geospatial Intelligence, Executive BI, Trained ML/XAI, Hybrid RAG, and Investment Scenario Modelling Platform for Andhra Pradesh.**

This repository implements the full-stack production platform for **AP Economic Intelligence AI** across **all 6 engineering phases (Zero PostgreSQL)**, covering all **26 current districts of Andhra Pradesh**, the **13 original districts historical Livestock Census (2007 vs 2019)**, and the **13-to-26 district reorganisation boundary crosswalk**.

---

## 1. Completed Phased Architecture (Phases 1–6 · Zero PostgreSQL)

| Phase | Milestone | Implemented Capabilities |
| :---: | :--- | :--- |
| **Phase 1** | Repository Audit & Readiness | Complete codebase audit, mathematical review, data quality report, and 6-phase engineering roadmap (`docs/audit/`) |
| **Phase 2** | Security, Math Fixes & CI | `helmet`, CORS allowlist, `express-rate-limit`, Zod payload validation, Digital Twin PCI continuity fix, Unlevered FCFF/DSCR separation, lazy-loaded code splitting, Vitest + Supertest CI |
| **Phase 3** | Firebase Cloud Layer & Leaflet GIS | Firebase Firestore + Google Auth RBAC (`Admin` / `Analyst`), hardened `firestore.rules`, SHA-256 provenance console, Admin verified district overrides, cloud-synced scenarios & risk reviews, interactive Leaflet `EPSG:4326` GIS with Haversine geodesic buffers |
| **Phase 4** | Trained ML, SHAP, ETS & Spatial GCN | Pure-TypeScript leak-free ML suite (`src/ml/`): Stratified K-Fold Random Forest & Softmax GBDT, exact Jacobi covariance PCA + K-Means++, 48-permutation Game-Theoretic SHAP, Liu-Ting-Zhou Isolation Forest, Holt Damped-Trend ETS walk-forward backtesting, and 2-layer Spatial GCN vs Non-Spatial MLP |
| **Phase 5** | Hybrid RAG, Agentic Tools & SSE | Zero-SQL Hybrid BM25 + Dense Semantic RRF corpus index (`src/ai/ragEngine.ts`), 5 Zod-validated deterministic analytical tools (`src/ai/agentTools.ts`), stateless (`store: false`) multi-turn Gemini Interactions API SSE orchestrator (`src/ai/orchestrator.ts`), and post-generation policy ID + numeric grounding audit |
| **Phase 6** | Real-Time Jobs, Power BI, PDF/XLSX & DevOps | Server-authoritative Async Compute Queue (`src/jobs/jobManager.ts`) + live `/api/v1/events/stream` SSE broadcast, zero-SQL Power BI Star Schema JSON/CSV/Power Query M feeds (`src/bi/semanticExport.ts`), formatted `PDFKit` briefs & 5-sheet `ExcelJS` workbooks, Prometheus `/api/v1/metrics`, non-root multi-stage `Dockerfile`, `docker-compose.yml`, and Cloud Run / Firestore backup runbook |

---

## 2. Technology Stack

| Layer | Technologies Implemented |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4 (Light & Dark Mode), Lazy-Loaded Workspaces |
| **Visualisation & GIS** | Recharts (Bar, Stacked Bar, Range Fan Charts, Area, Scatter/PCA, Histograms), Leaflet `EPSG:4326` Interactive GeoJSON Map + Schematic Contiguity View |
| **Cloud Persistence & Auth** | Firebase Firestore + Firebase Authentication (Google Sign-In RBAC) with hardened `firestore.rules` (Zero PostgreSQL) |
| **Backend Server** | Node.js 22, Express 4 (`server.ts`), `helmet`, `cors`, `express-rate-limit`, `zod` |
| **ML, RAG & AI Engine** | Pure-TypeScript ML (`src/ml/`), Hybrid BM25 + Semantic RRF RAG (`src/ai/ragEngine.ts`), 5 Deterministic Tools (`src/ai/agentTools.ts`), Server-side `@google/genai` Interactions API (`gemini-helium`, `store: false`, streaming SSE) |
| **BI & Enterprise Exports** | `PDFKit` formatted Executive Briefs (`.pdf`), `ExcelJS` 5-sheet Workbooks (`.xlsx`), Power BI Star Schema REST/CSV feeds & Power Query `.m` template |
| **Testing & DevOps** | Vitest + Supertest (8 test suites, 45 automated tests), GitHub Actions CI, Multi-stage `Dockerfile`, `docker-compose.yml`, Prometheus `/api/v1/metrics` |

---

## 3. Core Workspaces (7 Interactive Modules)

1. **Executive Power BI Dashboard (`src/components/ExecutiveDashboard.tsx`)** — Macro region slicers, Current vs Constant (2011–12) pricing, interactive 6-slider DEI sensitivity controls, Power BI Semantic Layer (`DAX`, `Live Feeds`, `Schema`), server-authoritative **Async Compute Queue** (live SSE progress for 4,000-trial Monte Carlo batches, Phase 4 ML retrains, and Power BI snapshots), and 26-district sortable matrix with CSV and `.xlsx` export.
2. **GIS & Spatial Intelligence (`src/components/GisSpatialModule.tsx`)** — Interactive Leaflet `EPSG:4326` district choropleth & centroids, 9 real-coordinate AP ports/airports/SEZs, true WGS84 Haversine kilometer buffer catchments, runtime `.geojson` boundary upload override, live Global Moran's I, and schematic contiguity view toggle.
3. **Livestock Census & Boundary Crosswalk (`src/components/LivestockCrosswalkModule.tsx`)** — Historical 2007 vs 2019 Cattle & Buffalo census strictly preserving the original 13-district geography (non-disaggregation discipline), 12-year CAGR, density per km², and the 13-to-26 reorganisation crosswalk.
4. **Forecasting & 2047 Economic Digital Twin (`src/components/DigitalTwinModule.tsx`)** — What-If scenario levers, 2019–2047 GDDP/PCI trajectories with smooth PCI continuity and true range prediction intervals, Firestore cloud-synced scenario snapshots, and Phase 4 **Holt Damped-Trend ETS Walk-Forward Backtest & Forecast** panel.
5. **Investment Intelligence & Monte Carlo (`src/components/InvestmentMonteCarloModule.tsx`)** — 8-sector Investment Opportunity Score matrix, Unlevered FCFF DCF calculator (NPV, Project IRR, Payback, Operating Margin, after-tax DSCR), seeded 1,000-trial Monte Carlo NPV distribution histogram, and normalized ±15% Tornado sensitivity chart.
6. **ML Lab, SHAP, Spatial GCN & Risk Desk (`src/components/MlXaiRiskModule.tsx`)** — 4-tab trained ML lab (Stratified K-Fold Random Forest & Softmax GBDT with Confusion Matrix, Exact Jacobi PCA + K-Means++ Silhouette/Davies-Bouldin, 48-Permutation Game-Theoretic SHAP waterfall, Liu-Ting-Zhou Isolation Forest + 2-Layer Spatial GCN vs Non-Spatial MLP benchmark) integrated with Firestore Risk Reviews.
7. **Policy Intelligence, Hybrid RAG & AI Research (`src/components/PolicyAiResearchModule.tsx`)** — Live SSE multi-turn streaming research assistant with Stop/Cancel control, live deterministic tool-execution traces, clickable verified RAG excerpts, citation/numeric grounding audit badge, Hybrid RAG Corpus Search explorer, Automated Report Studio, SHA-256 dataset provenance uploads, and Admin verified district overrides.

---

## 4. Backend REST & SSE API Reference (`server.ts`)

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
| `/api/v1/export/workbook.xlsx` | `GET` | Styled 5-sheet `ExcelJS` Workbook (`?region=All\|North Andhra\|Coastal Andhra\|Rayalaseema`) |
| `/api/v1/jobs` | `GET`, `POST` | List or submit server-authoritative async compute jobs (`monte-carlo-batch`, `ml-retrain`, `bi-refresh`) |
| `/api/v1/jobs/:jobId` | `GET` | Retrieve status, progress, and structured result for a specific compute job |
| `/api/v1/events/stream` | `GET` | Live Server-Sent Events stream broadcasting server-authoritative job snapshots & updates |
| `/api/v1/metrics` | `GET` | Prometheus text exposition (`text/plain; version=0.0.4`) process, HTTP, SSE & job metrics |

---

## 5. Running, Testing & Deploying

```bash
# Install dependencies
npm install

# Run full-stack development server on port 3000
npm run dev

# Run all 45 automated tests (Vitest + Supertest)
npm test

# TypeScript strict check
npm run lint

# Build production frontend bundle
npm run build

# Run production container via Docker Compose
docker compose up --build -d
```

See `docs/operations/PRODUCTION_RUNBOOK.md` for Google Cloud Run deployment, Prometheus scraping, and scheduled Firebase Firestore backup/restore procedures.
