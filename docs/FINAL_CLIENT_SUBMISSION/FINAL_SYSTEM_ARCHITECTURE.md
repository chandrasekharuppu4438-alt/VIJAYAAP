# Final System Architecture — AP Economic Intelligence AI

**Architecture Pattern:** Zero-PostgreSQL Full-Stack TypeScript SPA + Express 4 REST/SSE API + Firebase Firestore/Auth + Pure-TypeScript ML & Hybrid RAG.

---

## 1. High-Level Component Architecture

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

---

## 2. Backend Endpoint Inventory (`server.ts` — 29 Endpoints)

- **System & Data (2):** `GET /api/v1/health`, `GET /api/v1/districts`
- **Machine Learning (2):** `GET /api/v1/ml/pipeline`, `GET /api/v1/ml/forecast/:districtId`
- **Hybrid RAG & AI (4):** `GET /api/v1/rag/search`, `POST /api/v1/ai/chat/stream`, `POST /api/v1/ai/research`, `POST /api/v1/ai/report`
- **Power BI & Exports (6):** `GET /api/v1/bi/semantic-model`, `GET /api/v1/bi/tables/:tableName`, `GET /api/v1/bi/powerbi-template.m`, `GET /api/v1/export/brief.pdf`, `POST /api/v1/export/cabinet-dossier.pdf`, `GET /api/v1/export/workbook.xlsx`
- **Quantitative Simulation & Optimization (10):** `POST /api/v1/optimize/budget`, `POST /api/v1/stress-test`, `POST /api/v1/policy/incentive-roi`, `POST /api/v1/vision2047/statewide`, `POST /api/v1/portfolio/optimize`, `POST /api/v1/logistics/optimize`, `POST /api/v1/dairy/simulate`, `POST /api/v1/fiscal/sustainability`, `POST /api/v1/energy/grid-transition`, `POST /api/v1/workforce/dividend`
- **Async Jobs, SSE & Observability (5):** `GET /api/v1/jobs`, `POST /api/v1/jobs`, `GET /api/v1/jobs/:jobId`, `GET /api/v1/events/stream`, `GET /api/v1/metrics`

---

## 3. Data & Persistence Architecture (Zero PostgreSQL)

- **Static & Analytical Baselines (`src/data/`):** `apDistricts.ts` (26 districts, 9 hubs), `apSupplemental.ts` (13-district historical livestock, 13-to-26 crosswalk, 6 policies, 8-entry data registry), `apGeoJson.ts` (26 synthetic faceted rings + WGS84 hub coordinates).
- **Cloud Persistence (`src/services/firestoreService.ts`, `firestore.rules`):** Collections `/userProfiles`, `/admins`, `/scenarios`, `/riskReviews`, `/datasetUploads`, `/districtOverrides`.
- **In-Memory Job Queue (`src/jobs/jobManager.ts`):** Ephemeral server-authoritative queue for `monte-carlo-batch`, `ml-retrain`, and `bi-refresh` jobs, broadcasting state over `/api/v1/events/stream`.
