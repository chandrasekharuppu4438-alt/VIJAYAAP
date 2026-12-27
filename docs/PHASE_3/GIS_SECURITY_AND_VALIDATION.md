# GIS Security & Validation — Phase 3 Stage 7

- **Authentication:** `POST /api/v1/gis/validate-geometry`, `POST /api/v1/gis/spatial-statistics`, and `POST /api/v1/gis/accessibility` enforce `requireFirebaseAuth` (`401`/`403`) when `REQUIRE_API_AUTH=true`. Frontend requests use `authFetch` (`src/services/gisApi.ts`) with `AbortController` cancellation.
- **Abuse Prevention:** `express.json({ limit: '64kb' })`, `mlRouteLimiter` (`30` requests / 15 min), and Zod caps (`permutations <= 1999`, `k <= 10`, `maxThresholdKm <= 1000`).
- **Truthfulness Guardrails:** Requests for `contiguity` weights on illustrative polygons or `network-shortest-path`/`travel-time` without road graphs return `HTTP 422` with explicit explanations rather than synthetic results.
