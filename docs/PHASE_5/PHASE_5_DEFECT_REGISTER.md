# VIJAYAAP — Phase 5 Defect & Risk Register

**Branch:** `phase-3/gis-intelligence`

| ID | Severity | Area | Finding & Evidence | Remediation / Action Required | Blocks Release? |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **P5-DEF-01** | **High** | Supply Chain (`5A`) | Online `bun audit` against `bun.lock` is **BLOCKED** locally (`bun` CLI absent, offline environment). | Run `bun audit` via `.github/workflows/ci.yml` (`oven-sh/setup-bun@v2`) on a connected runner. | **Yes (Pre-prod)** |
| **P5-DEF-02** | **High** | Browser QA (`5B`) | Interactive browser rendering, responsive layout, Leaflet/Recharts DOM, and Firebase Google OAuth flows are **NOT TESTED** locally. | Execute Playwright + manual Google OAuth smoke suite against staging. | **Yes (Pre-prod)** |
| **P5-DEF-03** | **Medium** | Bundle Size (`5L`) | `charts-vendor` chunk remains **529.21 kB** (`144.55 kB` gzip), triggering Vite's >500 kB chunk warning. | Lazy-load heavy chart sub-panels or accept as Recharts core footprint. | No |
| **P5-DEF-04** | **Medium** | Load Testing (`5L`) | Local 50-request concurrency check (`494.47 ms`) is a single-node test, not a distributed production load test. | Run k6/Artillery load test against staging before SLA sign-off. | No |
| **P5-DEF-05** | **Medium** | Official GIS (`5D`) | Official SOI/APSAC 26-district and 679-mandal polygons remain `MISSING` (`SRC-SOI-APSAC-GIS`); 680-vs-679 mandal discrepancy unresolved. | Ingest verified APSAC/SOI GeoJSON via Admin `/api/v1/gis/ingest`. | No (Disclosed) |
| **P5-DEF-06** | **Low** | Livestock (`5C`) | 26-district livestock disaggregation remains `MISSING` (`SRC-DAHD-LIVESTOCK-20` has 13-district 2019 census only). | Retain `MISSING` classification until official 26-district census release. | No (Disclosed) |
