# GIS API Reference — Phase 3 Stage 7

All endpoints are mounted under `/api/v1/gis/*` in `server.ts` and protected by `mlRouteLimiter` (30 requests / 15 min) + `generalApiLimiter`.

| Endpoint | Method | Auth (`REQUIRE_API_AUTH=true`) | Description |
| :--- | :---: | :--- | :--- |
| `/api/v1/gis/overview` | `GET` | Public (Read-only) | Returns hierarchy coverage, 17-layer inventory, available methods, and limitations |
| `/api/v1/gis/layers` | `GET` | Public (Read-only) | Filterable by `category`, `administrativeLevel`, `provenance`, `availability` |
| `/api/v1/gis/layers/:id` | `GET` | Public (Read-only) | Returns metadata & hierarchy compatibility for a single layer (`404` if missing) |
| `/api/v1/gis/administrative-units` | `GET` | Public (Read-only) | Filterable by `level`, `parentId`, `status` (returns only available records) |
| `/api/v1/gis/validate-geometry` | `POST` | `requireFirebaseAuth` (`401`/`403`) | Validates GeoJSON (`EPSG:4326` / `EPSG:3857`) without silent repair or persistence |
| `/api/v1/gis/spatial-statistics` | `POST` | `requireFirebaseAuth` (`401`/`403`) | Runs Global Moran's I, LISA, & Gi* (`permutations <= 1999`; rejects `contiguity` with `422`) |
| `/api/v1/gis/accessibility` | `POST` | `requireFirebaseAuth` (`401`/`403`) | Runs Haversine accessibility (`422` if `network-shortest-path` or `travel-time` requested) |
