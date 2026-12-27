# Known Limitations — AP Economic Intelligence AI

This document discloses all known data, modeling, testing, and operational limitations as of 2026-12-27.

---

## 1. Data & Geospatial Limitations
1. **Illustrative Economic Baseline (`src/data/apDistricts.ts`):** Bundled 26-district GDDP/NDDP/PCI figures are calibrated analytical baselines (`DS-001`, `DS-004`, `DS-005` marked `ILLUSTRATIVE_BASELINE`). 25 of 26 districts exhibit >1% divergence between reported `perCapitaIncomeRs` and `(nddpCurrentCr * 100) / populationLakhs`; `nddpCurrentCr / gddpCurrentCr` is uniformly `~0.900`; `gddpConstantCr / gddpCurrentCr` is uniformly `~0.642`; and 2019–2024 history is algebraically back-casted.
2. **Illustrative Livestock & Unverified Crosswalk (`src/data/apSupplemental.ts`):** `HISTORICAL_LIVESTOCK_13` (`14.07M` total in 2019) diverges from official 20th Livestock Census AP totals (~`10.82M`). `DISTRICT_CROSSWALK` sums to `680` mandals (`+1` over official `679`) and is marked `'Pending Gazette Verification'`.
3. **Synthetic GeoJSON Polygons (`src/data/apGeoJson.ts`):** District boundaries are generated as 8-vertex faceted rings around centroids (`buildFacetedRing()`), not Survey of India `EPSG:4326` administrative polygons.

## 2. Scientific & ML Limitations
4. **Small Sample Size (`N = 26`):** All ML models (`RandomForest`, `GBDT`, `PCA`, `K-Means++`, `IsolationForest`, `Spatial GCN`, `MLP`) operate on 26 districts. With 4-fold CV (~6–7 test districts/fold) and 97 parameters in the 2-layer GCN, metrics verify algorithmic implementation rather than generalizable out-of-sample predictive accuracy.
5. **Local RAG Dense Embeddings (`src/ai/ragEngine.ts`):** Dense semantic similarity in Hybrid RRF uses local TF-IDF word unigrams + character 3-grams, not external `gemini-embedding` vectors, and searches the bundled corpus rather than external AP Government PDFs.

## 3. Testing & Runtime Verification Limitations
6. **No Automated Browser/DOM E2E Suite:** React components in `src/components/` compile cleanly (`tsc` + `vite build`) and `GET /` serves HTTP 200, but interactive UI rendering, Light/Dark mode toggling, and chart/button interactions across all 12 workspaces were not executed in a live browser during this audit.
7. **External Cloud Dependencies:** Live Gemini AI streaming (`/api/v1/ai/*`) requires `GEMINI_API_KEY`; live Firebase Google Sign-In/Firestore persistence requires authorized browser origin and Firebase project connectivity.
8. **Ephemeral Job Queue (`src/jobs/jobManager.ts`):** Async compute jobs are stored in-memory and reset on server restart.
9. **Docker Compose `.env` Requirement:** `docker-compose.yml` requires a local `.env` file (copied from `.env.example`) before `docker compose up`.
