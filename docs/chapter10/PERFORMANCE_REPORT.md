# VIJAYAAP — Chapter 10 Performance Report

**Measured Target:** Root Phase 1–6 Application (`server.ts` + `dist/` built via `vite build`)  
**Runtime:** Node.js `v22.24.0` · Vite `8.4.6`  
**Measurement Date:** 2026-12-27 (live single-pass socket benchmark against `createApp()` on `127.0.0.1` ephemeral port)

---

## 1. Frontend Production Bundle (`/dist/`)

- **Build Time:** **`1.96 s`** (`2,331` modules transformed)
- **Total Output Size:** **`2,702.7 KB`** across **`30`** asset files
- **Initial Shell Entry JS (`index-rUTUl1L0.js`):** **`125.45 KB` raw (`34.80 KB` gzip)**
- **CSS (`index-BNLpXWDJ.css`):** `66.24 KB` raw (`10.81 KB` gzip); Leaflet CSS `15.09 KB` raw (`6.36 KB` gzip)

| Notable Lazy/Vendor Chunk | Raw Size | Gzip Size |
| :--- | :---: | :---: |
| `firebase-vendor-C2Y4XMNA.js` | `581.55 KB` | `174.83 KB` |
| `charts-vendor-DRi8qRxp.js` | `566.69 KB` | `156.73 KB` |
| `react-vendor-D7Bh0G_F.js` | `394.21 KB` | `120.42 KB` |
| `gis-vendor-BKcECyKn.js` | `148.17 KB` | `43.01 KB` |
| `DigitalTwinModule-DscLEe66.js` | `78.32 KB` | `14.44 KB` |
| `GisSpatialModule-CWRte5aH.js` | `77.65 KB` | `16.85 KB` |
| `PolicyAiResearchModule-kNWtvsXT.js` | `75.79 KB` | `16.69 KB` |
| `EnterpriseBiExportModule-BMtEQMzd.js` | `69.39 KB` | `13.98 KB` |
| `MlXaiRiskModule-dumyy6nc.js` | `67.74 KB` | `12.63 KB` |
| `ExecutiveDashboard-DxIl154K.js` | `52.16 KB` | `9.85 KB` |

*(Vite emitted one advisory warning for vendor chunks >500 KB — `firebase-vendor` and `charts-vendor`, both cached across route transitions.)*

---

## 2. Server Boot, Shutdown & Memory Footprint

| Metric | Live Measured Value | Assessment |
| :--- | :---: | :--- |
| Express App Init + Listen (`bootMs`) | **`33.13 ms`** | Fast container cold start |
| Graceful `server.close()` (`shutdownMs`) | **`0.87 ms`** | Instant idle drain |
| Resident Set Size (`RSS`) | **`268.7 MB`** | Comfortably fits `512 MB–1 GB` Render / Cloud Run tier |
| V8 Heap Used | **`59.5 MB`** | Lean footprint |
| V8 Heap Total | **`82.2 MB`** | Healthy headroom |

---

## 3. Live Single-Pass Endpoint Latency Profile

| Endpoint | HTTP Status | Measured Latency | Notes |
| :--- | :---: | :---: | :--- |
| `GET /api/v1/health` | `200` | `77.82 ms` | First cold fetch in process |
| `GET /api/v1/ready` | `200` | `134.10 ms` | Includes initial Hybrid RAG index build |
| `GET /api/v1/districts` | `200` | `8.34 ms` | Full 26-district computed analytics |
| `GET /api/v1/data-quality/scorecard` | `200` | `7.13 ms` | Dynamic 11-rule validation & scoring |
| `GET /api/v1/bi/semantic-model` | `200` | `9.82 ms` | 5-table Power BI Star Schema + SHA-256 |
| `GET /api/v1/ml/forecast/visakhapatnam?horizon=5` | `200` | `8.95 ms` | Holt Damped-Trend ETS walk-forward |
| `GET /api/v1/rag/search?q=visakhapatnam+industrial&topK=4` | `200` | `7.18 ms` | BM25 + TF-IDF hybrid retrieval |
| `GET /api/v1/metrics` | `200` | `3.51 ms` | Prometheus `0.0.4` scrape |
| `GET /api/v1/does-not-exist` | `404` | `5.69 ms` | JSON 404 (no HTML leak) |
| `POST /api/v1/water/irrigation` | `200` | `38.71 ms` | 26-district 4-basin 11-year simulation |
| `GET /api/v1/ml/pipeline?k=4&folds=4&seed=2026` | `200` | `642.82 ms` | CPU-bound RF/GBDT/PCA/IF/Spatial GCN pipeline |

**Bottleneck Note:** `GET /api/v1/ml/pipeline` is CPU-bound synchronous matrix compute (`642.82 ms` single request). Under high concurrent load, consider response caching keyed by `(k, folds, seed)` or running multiple worker instances.
