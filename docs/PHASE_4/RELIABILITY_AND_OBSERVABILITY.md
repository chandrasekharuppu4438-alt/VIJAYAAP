# VIJAYAAP — Phase 4 Workstream L: Reliability & Observability

**Branch:** `phase-3/gis-intelligence`

## 1. Health, Readiness & Prometheus Metrics (`server.ts`)
- **`GET /api/v1/health`:** Preserved existing liveness check.
- **`GET /api/v1/ready`:** Added readiness probe returning HTTP `200` with `{ ready: true, districtsLoaded: 26 }` once baseline district data is loaded.
- **`GET /api/v1/metrics`:** Extended Prometheus text exposition with:
  - `ap_econ_http_request_duration_ms_avg` — cumulative average request latency across `/api/v1` requests.
  - `ap_econ_process_resident_memory_bytes` — live `process.memoryUsage().rss` gauge.

## 2. Graceful Shutdown
- `startServer()` registers `SIGINT` and `SIGTERM` handlers that invoke `server.close(...)` to drain in-flight HTTP requests, with a `10 s` forced-exit safety timeout if connections remain open.

## 3. Verified Reliability & Failure-Isolation Guards (`tests/workstreamLPerf.test.ts`)
| Guard / Failure Mode | Verified Behavior |
| :--- | :--- |
| Malformed JSON body (`POST /api/v1/optimize/budget`) | Rejected with HTTP `400` |
| Oversized JSON payload (`80 KB > 64 KB` limit) | Rejected with HTTP `413` |
| Invalid GeoJSON (`POST /api/v1/gis/validate-geometry`) | Returns HTTP `200` with `valid: false` and structured errors |
| Unknown district filter (`filterExecutiveAnalytics`) | Safely returns `[]` without throwing |
| Partial batch failure (`runBoundedBiBatch`) | `visakhapatnam` succeeds (`ok`), `invalid-district-xyz` isolated (`error`) |
