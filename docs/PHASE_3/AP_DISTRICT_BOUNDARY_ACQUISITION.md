# Andhra Pradesh 26-District Boundary Acquisition Report

## 1. Authoritative Target
- **Target Geography:** 26 districts created under the Andhra Pradesh Reorganisation Gazette Notifications (G.O.Ms.No. 165–192, April 2022).
- **Primary Authoritative Source:** Survey of India Online Maps Portal (`https://onlinemaps.surveyofindia.gov.in`), Administrative Boundary Database (ABDB).
- **Secondary State Source:** Andhra Pradesh Space Applications Centre (`https://apsac.ap.gov.in`).

## 2. Current Acquisition Status & Access Barrier
- **Download Status:** `portal_login_required`. Survey of India requires interactive registration and Indian mobile OTP sign-in, and distributes boundaries primarily as Shapefiles (`.shp`), which must be converted to RFC 7946 GeoJSON (`EPSG:4326`) prior to browser ingestion.
- **Built-in Fallback Classification:** `ILLUSTRATIVE` (`layer-admin-districts-26`). The 26 built-in polygons in `src/data/apGeoJson.ts` are synthetic 8-vertex rings around district centroids and are **never** labeled `OFFICIAL_VERIFIED`.

## 3. Ingestion & Verification Readiness
When an Admin downloads the official Survey of India Shapefile, converts it to GeoJSON (`EPSG:4326`), and uploads it to `POST /api/v1/gis/ingest` with `adminOfficialAttestation: true`:
1. `validateGeoJson` verifies RFC 7946 structure, ring closure, coordinate bounds, and self-intersections.
2. `GisIngestionPipeline` checks bounding-box containment within Andhra Pradesh, detects duplicate feature IDs, and matches all 26 district identifiers against `AdministrativeHierarchyIndex`.
3. Only after geometry validation, administrative verification, and Admin attestation does the layer transition to `OFFICIAL_VERIFIED`.
