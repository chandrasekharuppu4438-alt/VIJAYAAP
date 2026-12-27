# VIJAYAAP — Phase 4 Workstream L: API Scalability Report

**Branch:** `phase-3/gis-intelligence`

## 1. Concurrency & Throughput Controls
- **Readiness & Baseline Serving:** `GET /api/v1/districts` serves cached baseline analytics (`26` districts) without per-request recalculation.
- **Concurrent Request Verification:** Tested in `tests/workstreamLPerf.test.ts` with `20` simultaneous `GET /api/v1/districts` requests via `Promise.all`; all `20` returned HTTP `200` within `< 5000 ms` total wall time.
- **Bounded Batch Processing:** `runBoundedBiBatch()` enforces `MAX_BI_BATCH_ITEMS = 50` and isolates invalid district identifiers per item (`status: 'error'`) without aborting valid district calculations.
- **Rate Limiting & Body Bounds:**
  - Global JSON body limit remains tightly bounded at `64 kb` (returning HTTP `413` on oversized payloads), while dedicated ingestion routes apply route-specific `2 mb` limits before the global parser.
  - AI, ML, export, and async job routes enforce dedicated `express-rate-limit` windows.

## 2. Caching & Invalidation Strategy
- `SpatialIntelligenceService` caches `computeSpatialBundle(analytics, datasetVersion)` in an 8-entry bounded `Map` and exposes `clearCache()` for deterministic invalidation when datasets or weights change.
- `createApp()` caches static baseline `AP_DISTRICTS` analytics for `GET /api/v1/districts` while preserving dynamic computation for parameterized simulation/optimization endpoints.
