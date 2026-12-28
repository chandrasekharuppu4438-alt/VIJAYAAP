# VIJAYAAP — Chapter 9 Performance & Resource Benchmark Report

**Benchmark Harness:** `/ch9/scripts/runUnifiedQaAndBenchmarks.ts`  
**Raw Measurement Archive:** `/ch9/ch9_qa_benchmark_report.json`  
**Build Tooling:** `vite@8.4.6` (`vite build --config ch9/vite.config.ch9.ts`)

---

## 1. Unified Frontend Production Bundle (`/ch9/dist/`)

- **Total Vite Build Duration:** `2.08 s`
- **Total Output Across All 28 Lazy-Split Assets:** `3,505.6 KB` (`3.42 MiB`)
- **Initial Shell Entry Chunk (`index-BaAnZnyd.js`):** **`109.49 KB` raw (`29.87 KB` gzip)** — ensures fast first paint because all 12 preserved workspaces and all 7 Official 26-District Suite views load on demand via `React.lazy`.

| Asset Chunk | Raw Size | Role |
| :--- | :---: | :--- |
| `UnifiedEnterpriseViews-BFueU6CR.js` | `850.3 KB` (`124.2 KB` gzip) | Lazy-loaded 7 Official 26-District Suite views |
| `vijayaap-firebase-C2Y4XMNA.js` | `581.6 KB` | Shared Firebase Auth & Firestore client SDK |
| `vijayaap-charts-DRi8qRxp.js` | `566.7 KB` | Shared Recharts visualization vendor chunk |
| `vijayaap-react-BzyBIiy2.js` | `394.2 KB` | React 19 runtime vendor chunk |
| `vijayaap-leaflet-BJ2Mm6g-.js` | `148.2 KB` | Shared Leaflet GIS mapping vendor chunk |
| `index-BaAnZnyd.js` | `109.5 KB` (`29.9 KB` gzip) | Initial unified app shell, navigation & district switcher |
| `DigitalTwinModule-CcJjMRVY.js` | `78.3 KB` | Lazy-loaded original Digital Twin workspace |
| `GisSpatialModule-flv3CwPM.js` | `77.7 KB` | Lazy-loaded original GIS Spatial workspace |
| `PolicyAiResearchModule-CcP8nkPm.js` | `75.8 KB` | Lazy-loaded original Policy AI Research workspace |
| `index-D78EG40N.css` | `41.1 KB` | Unified Tailwind CSS v4 stylesheet |

---

## 2. Server Lifecycle & Runtime Memory Footprint

Measured on the unified Express server hosting both frozen `/api/v1/*` (30 routes) and unified `/api/v2/*` (14 routes) plus static `/ch9/dist/` delivery:

| Metric | Measured Value | Target / Assessment |
| :--- | :---: | :--- |
| Cold Server Boot (`unifiedServer.ts`) | **`1,235.6 ms`** | Well within `< 3,000 ms` enterprise target |
| Graceful Shutdown (`SIGTERM`/`SIGINT`) | **`0.5 ms`** | Instant clean socket drain |
| Process Resident Set Size (RSS) | **`388.5 MB`** | Comfortably fits `512 MB–1 GB` container tier |
| Node.js V8 Heap Used | **`94.3 MB`** | Lean in-memory footprint with zero raw dataset duplication |

---

## 3. Isolated Endpoint Latency Benchmarks (`15` Iterations Each)

| Endpoint | Median (`p50`) | `p95` Latency | Notes |
| :--- | :---: | :---: | :--- |
| `GET /api/v1/districts` | `7.49 ms` | `78.28 ms` | Preserved Chapters 1–5 baseline endpoint |
| `GET /api/v2/districts` | `6.73 ms` | `14.04 ms` | Full 26-district unified records (official + baseline) |
| `GET /api/v2/districts/visakhapatnam` | `2.55 ms` | `5.59 ms` | Single-district canonical lookup |
| `GET /api/v2/gis` | `3.13 ms` | `4.21 ms` | 26-district spatial & 679-mandal intelligence |
| `GET /api/v2/gis/geojson/26-districts` | `2.71 ms` | `20.34 ms` | 26-feature `EPSG:4326` GeoJSON stream |
| `GET /api/v2/investment/matrix` | `6.12 ms` | `15.75 ms` | 26-district investment readiness matrix |
| `GET /api/v2/health` (Live SHA-256) | `240.68 ms` | `309.49 ms` | Performs live SHA-256 verification across all 13 raw dataset entries (~65 MB on disk) |

---

## 4. Concurrent Mixed-Workload Stress Test

- **Workload:** `42` simultaneous concurrent requests spanning `14` mixed `/api/v1/*` and `/api/v2/*` routes — intentionally including the CPU-intensive transductive Spatial GCN + SHAP endpoint (`GET /api/v1/ml/pipeline`).
- **Success Rate:** **`42 / 42` HTTP `200 OK` (`100%` reliability, `0` timeouts, `0` 5xx errors)**.
- **Latency Distribution under Mixed CPU Contention:** `p50 = 1,901.3 ms`, `p95 = 2,832.0 ms`, `max = 3,208.0 ms`.
- **Observation & Production Recommendation:** Standard `/api/v2/*` endpoints stay under `16 ms p95` in isolation; under heavy concurrent `/api/v1/ml/pipeline` execution, Node's single-threaded event loop queues concurrent requests behind synchronous matrix computation. For high-concurrency production deployments, caching `/api/v1/ml/pipeline` responses or scaling across 2–4 worker replicas eliminates queuing completely.

---

## 5. AI Service Latency & Timeout Resilience

- Both `/api/v1/ai/research` and `/api/v2/ai/tasks` enforce strict server-side timeouts and structured error sanitization (`AiTimeoutError` → `504` / clean error envelope), verified in `tests/api.test.ts` and `ch8/scripts/runLiveAiAndResilienceEval.ts`.
- Pre-orchestrator prompt-injection filtering rejects unsafe queries in `< 2 ms` before any outbound Gemini network call occurs.
