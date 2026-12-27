# VIJAYAAP — Phase 4 Workstream L: Performance Benchmarks

**Branch:** `phase-3/gis-intelligence`  
**Test Suite:** `tests/workstreamLPerf.test.ts` (Vitest `5.1.2`, Node.js `v22`, `performance.now()`)  
**Run Date:** Verified during Workstream L acceptance (`46/46` test files, `224/224` tests passing, `tsc --noEmit` 0 errors, `vite build` 1.36 s).

## 1. Engine Latency Benchmarks (Measured)

| Operation | Iterations | Median (ms) | P95 (ms) | Min (ms) | Max (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `buildExecutiveKpiOverview` (26 districts) | 25 | 0.037 | 0.253 | 0.021 | 0.391 |
| `computeConfigurableBenchmark` (5 districts) | 25 | 0.048 | 0.408 | 0.035 | 0.493 |
| `SpatialIntelligenceService.computeSpatialBundle` (cold) | 10 | 13.241 | 26.039 | 9.355 | 26.039 |
| `SpatialIntelligenceService.computeSpatialBundle` (warm cache) | 25 | 0.002 | 0.007 | 0.002 | 0.025 |
| `run2047ScenarioMonteCarlo` (150 iterations) | 15 | 12.591 | 53.490 | 6.754 | 53.490 |
| `buildBiReport` + `exportBiReportCsv` + `exportBiReportHtml` | 15 | 3.709 | 11.856 | 2.783 | 11.856 |

## 2. Key Takeaways
- **Spatial Bundle Cache:** Warm cache hits run in `0.002 ms` median vs `13.241 ms` cold (**~6,620x faster**).
- **Interactive Analytical Engines:** Executive KPI, 5-district comparator, and BI CSV/HTML export all complete well under `15 ms` P95.
- **Monte Carlo 2047 (150 iterations):** Completes in `12.591 ms` median (`53.490 ms` P95), suitable for interactive scenario exploration.
