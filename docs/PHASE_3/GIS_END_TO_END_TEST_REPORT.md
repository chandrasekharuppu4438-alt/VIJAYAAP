# GIS End-to-End Test Report (Stage 12)

Executed via `vitest run` (`tests/gisEndToEnd.test.ts`, 2 suites, 894 ms total; full repo: 34 files, 181/181 tests passed in 14.34s).

## E2E Workflow Coverage (`tests/gisEndToEnd.test.ts`)
1. **Source Registry:** `GET /api/v1/gis/sources` verified >= 10 candidate sources.
2. **Authentication & Authorization:** `POST /api/v1/gis/ingest` rejected `401` unauthenticated, `403` Analyst, and accepted `200` Admin.
3. **Ingestion, SHA-256 & Provenance:** Valid GeoJSON ingested with SHA-256 checksum, classified `OFFICIAL_PENDING_VALIDATION` without explicit attestation, and rejected duplicate checksum with `409`.
4. **Quality Assessment & History:** Admin `POST /api/v1/gis/quality/assess` returned `isOfficialGovernmentCertification: false` and appended to `GET /api/v1/gis/quality/history`.
5. **Spatial Statistics:** `contiguity` rejected (`422`), `permutations: 5000` rejected (`400`), `knn` (`permutations: 99`) returned `200` with `globalMoran.eligible: true`.
6. **Accessibility:** `network-shortest-path` rejected (`422`); `straight-line-haversine` returned `200` across 26 districts.
7. **Exports:** Formula-sanitized CSV generated for 26 districts + header (27 lines).
