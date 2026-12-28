# VIJAYAAP — System Architecture Specification

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Version:** 2026.12 Delivery Build

---

## 1. Architectural Overview

VIJAYAAP is a unified full-stack TypeScript application running a lazy-loaded React 19 Single-Page Application (SPA) served alongside an Express 4 REST/SSE API server (`server.ts`) and backed exclusively by **Firebase Authentication** and **Cloud Firestore** (strictly zero PostgreSQL / SQL database dependencies).

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Client Layer (React 19 · TypeScript · Vite 8 · Tailwind CSS v4)        │
│ • 12 Lazy-Loaded Workspaces + 8 Domain Sub-Studios (Phases 12–19)      │
│ • Recharts Visualizations + Leaflet EPSG:4326 GIS + Command Palette    │
│ • Firebase Web SDK (Google Auth + Real-Time Firestore Persistence)     │
└───────────────────┬───────────────────────────────────────┬─────────────┘
                    │ REST JSON / SSE Streams (/api/v1/*)   │ Firestore SDK
                    ▼                                       ▼
┌───────────────────────────────────────────┐  ┌──────────────────────────┐
│ Express 4 Backend (Node 22 · server.ts)   │  │ Cloud Firestore & Auth   │
│ • Helmet, CORS Allowlist, Rate Limits     │  │ • 6 Hardened Collections │
│ • Zod Request Validation & 64KB Cap       │  │ • firestore.rules RBAC   │
│ • Pure-TS ML Pipeline (src/ml/)           │  │ • Zero PostgreSQL        │
│ • Hybrid BM25+Semantic RAG (src/ai/)      │  └──────────────────────────┘
│ • 16 Deterministic Agent Tools            │
│ • Server-Side Gemini Interactions API     │
│ • PDFKit + ExcelJS + Power BI Feeds       │
│ • AsyncJobManager + Prometheus Metrics    │
└───────────────────────────────────────────┘
```

---

## 2. Technology Stack

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Frontend Shell** | React 19, TypeScript 5, Vite 8, Tailwind CSS v4 | Modular SPA with Light/Dark theme (`@custom-variant dark`), per-workspace `ErrorBoundary`, `React.lazy` code splitting |
| **Charts & GIS** | Recharts 3, Leaflet 1.9 (`EPSG:4326`) | Interactive district charts, Pareto frontiers, Monte Carlo histograms, choropleth maps, geodesic buffers |
| **Backend Server** | Node.js 22, Express 4 (`server.ts`), Zod 4 | Input-validated REST APIs, SSE event streams, PDF/XLSX generation, Gemini proxy |
| **Cloud Persistence & Auth** | Firebase 13 (Auth + Firestore) | Google Sign-In RBAC (`Admin` / `Analyst`), cloud scenarios, risk reviews, dataset provenance manifests, verified district overrides |
| **Machine Learning** | Pure TypeScript (`src/ml/`) | Leak-free K-Fold Random Forest & GBDT, Jacobi PCA + K-Means++, 48-permutation SHAP, Isolation Forest, Holt Damped-Trend ETS, 2-Layer Spatial GCN vs MLP |
| **AI Research & RAG** | `@google/genai` Interactions API + `src/ai/` | Hybrid BM25 + Semantic RRF index, 16 Zod-validated deterministic tools, citation/numeric grounding audit, offline RAG SSE fallback |
| **Enterprise Exports** | `PDFKit`, `ExcelJS`, `src/bi/semanticExport.ts` | District Brief PDF, 4-page Cabinet Dossier PDF, 5-sheet Excel Workbook, Power BI Star Schema JSON/CSV/Power Query `.m` |
| **Observability & Ops** | `/api/v1/health`, `/api/v1/ready`, `/api/v1/metrics`, `Dockerfile` | Health/readiness probes, Prometheus text exposition, non-root multi-stage container |

---

## 3. Code-Split Frontend Bundle Architecture

Vite builds `dist/` (~5.0 MB total uncompressed) into isolated vendor and workspace chunks:
- **Core Shell:** `index-*.js` (~147 KB) + `index-*.css` (~78 KB)
- **Vendor Chunks:** `charts-vendor` (Recharts), `firebase-vendor` (Firebase SDK), `gis-vendor` (Leaflet + CSS), `icons-vendor` (Lucide)
- **12 Lazy Workspace Chunks:** Each workspace (`ExecutiveDashboard`, `GisSpatialModule`, `DigitalTwinModule`, `MlXaiRiskModule`, etc.) loads on demand (69–100 KB each) so initial load remains fast.

---

## 4. State Isolation & Resilience Patterns

- **Workspace Fault Isolation:** `src/App.tsx` wraps `<Suspense>` in `<ErrorBoundary key={activeModule}>`, ensuring any transient error in one workspace allows one-click recovery without disrupting the rest of the application.
- **URL State Synchronization:** Active `module` and `district` sync bidirectionally with URL query parameters (`?module=...&district=...`) for shareable boardroom links.
- **Server-Side AI Isolation:** `GEMINI_API_KEY` is accessed strictly inside `server.ts`. When absent, `/api/v1/ai/chat/stream` degrades gracefully to deterministic Hybrid RAG retrieval instead of failing silently.
