# Known Limitations — AP Economic Intelligence AI

This document discloses all known data, GIS, ML/AI, Power BI, security, testing, and deployment limitations as of 2026-12-27.

---

## 1. Release & Deployment Status
1. **Not Deployed to Public Production:** The application runs in local/preview environments (and Google Sign-In works on authorized origins), but **no public production deployment URL exists** and live cloud deployment is not yet completed.

## 2. Security & Authorization Limitations
2. **GET Exports & SSE Auth:** `server.ts` enforces `verifyFirebaseIdToken` on `/api/v1/ai/*`, `POST /api/v1/jobs`, and `POST /api/v1/export/cabinet-dossier.pdf` when `REQUIRE_API_AUTH=true` (and refuses to start in `NODE_ENV=production` without it). However, `<a href>` GET exports (`/api/v1/export/brief.pdf`, `/api/v1/export/workbook.xlsx`) and `EventSource` (`/api/v1/events/stream`) remain rate-limited public endpoints because browser navigation/`EventSource` cannot attach `Authorization: Bearer` headers. Also, `npm audit` reports 3 transitive vulnerabilities in `exceljs@4.4.0` (`unzipper`, `uuid`) whose only automated fix is a breaking SemVer downgrade to `exceljs@1.7.0`.

## 3. Data & GIS Limitations
3. **25/26 District PCI Mismatch (`src/data/apDistricts.ts`):** `populationLakhs` (`497.99` Lakhs, ~2011 Census scale) paired with 2024–25 GDDP causes 25 of 26 districts to diverge >1% from `PCI = (NDDP * 100) / Population`.
4. **Uniform Ratios & Synthetic History:** `nddpCurrentCr / gddpCurrentCr` is flat `~0.900`, `gddpConstantCr / gddpCurrentCr` is flat `~0.642`, and 2019–2024 history is back-casted via `buildHistory()`.
5. **680 vs 679 Mandal Discrepancy (`src/data/apSupplemental.ts`):** `AP_DISTRICTS` and `DISTRICT_CROSSWALK` sum to `680` mandals (`+1` over official `679`), marked `'Pending Gazette Verification'`.
6. **Unverified Livestock Baselines (`HISTORICAL_LIVESTOCK_13`):** 2019 totals (`14.07M`) diverge from official 20th Livestock Census AP totals (~`10.82M`).
7. **Missing Official Source Files:** `DATA_SOURCE_REGISTRY` (`DS-001`–`DS-008`) has no raw files, URLs, or SHA-256 checksums.
8. **Synthetic District Polygon Geometry (`src/data/apGeoJson.ts`):** `AP_DISTRICT_GEO` uses 8-vertex `buildFacetedRing()` polygons around centroids, not official Survey of India `EPSG:4326` boundaries.

## 4. ML, Forecasting & RAG/AI Limitations
9. **Small Sample Size (`N = 26`):** All ML models (`RandomForest`, `GBDT`, `PCA`, `K-Means++`, `IsolationForest`, experimental 2-layer `Spatial GCN`, `MLP`) operate on 26 districts, limiting out-of-sample predictive generalization.
10. **No Deep-Learning Forecasting or GAT/GraphSAGE:** Holt Damped-Trend ETS runs on back-casted short series; **no LSTM, GRU, TFT, GAT, or GraphSAGE** models exist.
11. **Local TF-IDF Dense Retrieval (`src/ai/ragEngine.ts`):** Dense similarity uses local TF-IDF unigrams + character 3-grams, **not** neural vector embeddings (`gemini-embedding`, `pgvector`, Qdrant).

## 5. Power BI, Testing & Runtime Limitations
12. **No Validated `.pbix`, Power BI Embedded, or Live DirectQuery:** Only JSON/CSV feeds, Power Query `.m`, DAX templates, PDFKit, and ExcelJS exports exist.
13. **No Automated Browser/DOM E2E Tests:** React components in `src/components/` compile and serve `200`, but interactive UI behavior across the 12 workspaces was not tested in a live browser during this audit.
14. **Ephemeral In-Memory Job Queue:** `AsyncJobManager` resets on server restart.
