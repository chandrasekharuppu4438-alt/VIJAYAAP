# Coordinate Reference System (CRS) Specification — Phase 3 Stage 3

## Supported Systems (`src/gis/coordinateUtils.ts`)
1. **`EPSG:4326` (WGS 84 Geographic):** `[longitude, latitude]` in decimal degrees (RFC 7946 axis order). Validated against `[-180, 180]` × `[-90, 90]`.
2. **`EPSG:3857` (WGS 84 / Pseudo-Mercator):** `[x, y]` in metres (`R = 6,378,137.0 m`, latitude clamped to `±85.05112878°`), used for web tile rendering and metric tolerances.
3. **Unsupported CRSs:** Explicitly rejected by `assertSupportedCrs()` rather than guessing.

## Geodesic & Spherical Assumptions
- **Distances (`haversineDistance`) & Buffers (`createGeodesicPointBuffer`):** Computed on IUGG/WGS84 mean spherical radius `R = 6,371,008.8 m` (`6,371.0088 km`). Planar degree distances are **never** treated as kilometres or metres.
- **Polygon Area (`computePolygonArea`):** Spherical excess formula (`spherical-excess-wgs84-mean-radius`), accurate within `~0.3%` at Andhra Pradesh latitudes (`12.5°N–19.3°N`) compared to ellipsoidal Karney geodesics.
