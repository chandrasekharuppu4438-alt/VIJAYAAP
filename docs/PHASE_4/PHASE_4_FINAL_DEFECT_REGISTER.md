# VIJAYAAP — Phase 4 Final Defect & Risk Register (Workstream M)

**Branch:** `phase-3/gis-intelligence`

| ID | Severity | Category | Description & Evidence | Owner / Action Required | Blocks Release? |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **DEF-M01** | **High** | Security / Supply Chain | Online dependency vulnerability audit via `bun.lock` is **BLOCKED** (`bun` CLI not installed locally; offline sandbox cannot reach registry). | DevSecOps / Run `bun audit` in connected CI runner before production release. | **Yes (Pre-prod)** |
| **DEF-M02** | **High** | QA / Browser E2E | Live browser rendering, responsive layout, chart/map DOM behavior, and Firebase Google OAuth Sign-In/refresh/logout are **NOT TESTED** (Playwright unavailable; no OAuth test account). | QA Lead / Run Playwright + manual Google OAuth smoke suite on staging. | **Yes (Pre-prod)** |
| **DEF-M03** | **Medium** | Performance / Bundle | `charts-vendor` chunk remains **529.21 kB** (`144.55 kB` gzip) after `firebase-vendor` split; triggers Vite >500 kB chunk warning. | Frontend / Lazy-load heavy Recharts sub-views or accept as non-blocking chart library footprint. | No |
| **DEF-M04** | **Medium** | Performance / Load | Workstream L `performance.now()` benchmarks and 20-request concurrency test are local microbenchmarks, not distributed production load tests. | SRE / Run k6/Artillery load test on staging before SLA sign-off. | No |
| **DEF-M05** | **Medium** | GIS / Official Data | Official 26-district and 679-mandal polygon boundaries are **MISSING**; map currently uses illustrative geometry, and 680-vs-679 mandal discrepancy remains unresolved pending APSAC/Gazette dataset ingestion. | GIS Data Steward / Ingest verified APSAC/SOI boundaries via Admin ingestion endpoint. | No (Explicitly disclosed) |
| **DEF-M06** | **Low** | Economic / Livestock Data | 26-district livestock disaggregation is **MISSING** (only 13-district 2019 census records exist). | Data Steward / Retain `MISSING` classification until official 26-district census release. | No (Explicitly disclosed) |
