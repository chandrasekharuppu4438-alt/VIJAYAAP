# GIS Data Ingestion Pipeline & Security Report (Stage 8)

## 1. Supported Formats & Pipeline Architecture
Implemented in [`src/gis/gisIngestionPipeline.ts`](../../src/gis/gisIngestionPipeline.ts):
- **GeoJSON (`.geojson`, `.json`):** Full RFC 7946 validation (`validateGeoJson`), CRS check (`EPSG:4326` / `EPSG:3857`), AP bounding-box check, duplicate feature ID detection, and administrative parent matching.
- **CSV Coordinates (`.csv`):** Parses `lat`/`latitude` and `lng`/`lon`/`longitude` columns into a validated `Point` `FeatureCollection`.
- **ZIP Archives (`.zip`):** Dependency-free local-header parser (`node:zlib`) supporting Store (`0`) and Deflate (`8`) with strict safety guards:
  - Rejects `..`, `/`, `\`, drive letters (`C:`), and null bytes.
  - Enforces max 2 MB archive size, max 20 entries, max 10 MB uncompressed size, and 25:1 compression-ratio zip-bomb limit.
  - Restricts archive contents to `.geojson`, `.json`, `.csv`, `.shp`, `.dbf`, `.shx`, `.prj`, `.cpg`, `.gpkg`.
- **Shapefile / GeoPackage (`.shp`, `.gpkg`):** Explicitly rejected with an actionable diagnostic requiring GeoJSON conversion (`ogr2ogr` / QGIS), because binary `.shp`/`.gpkg` parsers are not bundled in `package.json`.

## 2. Provenance Lifecycle & Versioned Replacement
Each ingestion tracks 6 discrete lifecycle booleans:
1. `metadataRegistered`
2. `fileAcquired`
3. `geometryParsed`
4. `geometryValidated`
5. `administrativeRelationshipVerified`
6. `officialProvenanceVerified`

Duplicate SHA-256 checksums are rejected (`HTTP 409`). Overwriting an existing `layerId` requires `replaceVersion: true`, incrementing `dataVersion` and preserving prior versions in `versionHistory`.

## 3. API Security
- `GET /api/v1/gis/sources`: Public read-only source discovery register.
- `POST /api/v1/gis/ingest`: Protected by `requireFirebaseAuth` (`401` if unauthenticated) + `requireAdmin` (`403` for Analyst) + `mlRouteLimiter` + Zod validation.
