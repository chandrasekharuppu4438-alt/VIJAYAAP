# GIS Boundary Provenance Report — Phase 2

- **Built-in Geometry (`src/data/apGeoJson.ts`):** `AP_DISTRICT_GEO` uses `buildFacetedRing()` to generate synthetic 8-vertex polygons around district centroids (`DS-007`, classified `ILLUSTRATIVE`).
- **Infrastructure Hubs (`AP_HUB_LATLNG`):** 9 WGS84 (`EPSG:4326`) coordinates (`DS-008`, classified `ESTIMATED`).
- **Official Source Required:** Survey of India (`https://surveyofindia.gov.in`) / AP Revenue Department `EPSG:4326` 26-district administrative boundaries.
- **Workaround Supported:** `GisSpatialModule.tsx` supports runtime `.geojson` boundary upload override for verified administrative polygons.
