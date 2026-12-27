# Project Architecture Audit — AP Economic Intelligence AI

**Audit Date:** 2026-12-27  
**Repository:** `chandrasekharuppu4438-alt/VIJAYAAP`

## 1. Verified Architecture Summary

- **Frontend:** React `19.0.1`, TypeScript (`tsc --noEmit` exits `0`), Vite `8.3.0`, Tailwind CSS v4 (`@tailwindcss/vite`), Recharts `3.11.3`, Lucide Icons, Leaflet `1.9.4`, `React.lazy()` code-splitting across 12 workspaces in `src/App.tsx`.
- **Backend:** Node.js `v22.20.0`, Express `4.21.2` (`server.ts`, 29 `/api/v1/*` endpoints: 14 `GET`, 15 `POST`), `helmet`, `cors` allowlist, `express-rate-limit`, `zod` validation, `pdfkit`, `exceljs`, SSE streaming (`/api/v1/events/stream`, `/api/v1/ai/chat/stream`), Prometheus `/api/v1/metrics`, in-memory `AsyncJobManager` (`src/jobs/jobManager.ts`).
- **Authentication & Database:** Firebase Authentication (Google Sign-In, `emailVerified` check) + Cloud Firestore (`src/lib/firebase.ts`, `src/contexts/FirebaseContext.tsx`, `src/services/firestoreService.ts`, `firestore.rules`, `firebase-blueprint.json`). Zero PostgreSQL, PostGIS, MongoDB, or Redis.
- **ML (`src/ml/`):** Pure-TypeScript Jacobi PCA + K-Means++ (`pcaKmeans.ts`), Random Forest + Softmax GBDT + 48-permutation Monte Carlo Shapley (`classificationShap.ts`), Liu-Ting-Zhou Isolation Forest + Holt Damped-Trend ETS + 2-Layer Spatial GCN vs Non-Spatial MLP (`anomalyGnnForecast.ts`).
- **AI / RAG (`src/ai/`):** Server-side `@google/genai` (`GEMINI_API_KEY`), Hybrid BM25 + local TF-IDF unigram/char-3-gram cosine RRF (`ragEngine.ts`), 15 deterministic tools (`agentTools.ts`), stateless (`store: false`) multi-turn orchestrator (`orchestrator.ts`) with post-generation citation & numeric audit.
- **BI (`src/bi/semanticExport.ts`):** 5-table Star Schema JSON/CSV, Power Query M script, PDFKit briefs/dossiers, ExcelJS 5-sheet workbooks.
- **Testing & DevOps:** 20 Vitest + Supertest suites (**103/103 tests passing**, 94.96% stmts / 95.29% lines on tested modules), `.github/workflows/ci.yml`, `Dockerfile`, `docker-compose.yml`.

## 2. Folder Structure

```text
VIJAYAAP/
├── .github/workflows/ci.yml
├── docs/
│   ├── FINAL_CLIENT_SUBMISSION/
│   ├── audit/
│   └── operations/PRODUCTION_RUNBOOK.md
├── src/
│   ├── ai/ (agentTools.ts, orchestrator.ts, ragEngine.ts)
│   ├── bi/ (semanticExport.ts)
│   ├── components/ (12 workspaces + 7 specialized panels + CommandPalette + ErrorBoundary)
│   ├── contexts/ (FirebaseContext.tsx)
│   ├── data/ (apDistricts.ts, apGeoJson.ts, apSupplemental.ts)
│   ├── jobs/ (jobManager.ts)
│   ├── lib/ (firebase.ts)
│   ├── ml/ (mlCore.ts, classificationShap.ts, pcaKmeans.ts, anomalyGnnForecast.ts, index.ts)
│   ├── services/ (firestoreService.ts)
│   ├── types/ (economic.ts)
│   ├── utils/ (analytics.ts + 11 domain engines/importers)
│   ├── App.tsx
│   └── main.tsx
├── tests/ (20 test files, 103 tests)
├── server.ts
├── firestore.rules
├── firebase-blueprint.json
├── Dockerfile
├── docker-compose.yml
└── package.json
```
