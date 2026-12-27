# Geospatial Engine Architecture — Phase 3 Stage 3

**Branch:** `phase-3/gis-intelligence`  
**Zero New Dependencies:** Pure TypeScript using existing `@types/geojson` and Node `node:crypto`.

## Module Inventory (`src/gis/`)
1. **`gisTypes.ts`** — Shared types for `SupportedCrs` (`EPSG:4326`, `EPSG:3857`), `GeoJsonValidationResult`, `HaversineDistanceResult`, `PolygonAreaResult`, `SpatialJoinMatch`, `SimplificationResult`, and `GisDatasetProvenance` (6 Phase 2 `IndicatorClassification` values).
2. **`coordinateUtils.ts`** — Coordinate validation, explicit CRS rejection for unsupported projections, `epsg4326To3857` / `epsg3857To4326` transforms, and `AP_SPATIAL_EXTENT`.
3. **`geoJsonValidator.ts`** — Non-mutating RFC 7946 validator supporting all 7 geometry types + `Feature` + `FeatureCollection` + `GeometryCollection`.
4. **`spatialOperations.ts`** — Haversine great-circle distance (`km` / `m`), ray-casting point-in-polygon with interior holes and `'boundary'` detection, spherical excess polygon area, geodesic point buffers, bounding boxes, and point-to-polygon spatial joins.
5. **`geometrySimplifier.ts`** — Non-mutating Douglas-Peucker simplification (`degrees` or `metres` tolerance) with post-simplification topology validation.
6. **`gisEngine.ts`** — Unified facade + baseline 26-district SHA-256 provenance tagging (`ILLUSTRATIVE`).

## Performance & Limitations
- Designed for 26 districts, 679 mandals, and large road/rail/hub collections without mutating source geometries.
- Planar segment intersection check in `hasRingSelfIntersection` is $O(V^2)$ per ring; suitable for district/mandal polygons; very dense (>10k-vertex) rings should be simplified first.
