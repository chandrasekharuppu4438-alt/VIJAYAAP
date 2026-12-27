# Official GIS Data Source Register (Phase 3 — Stage 8)

All candidate official and supplementary geographic data sources are cataloged in [`src/gis/gisSourceRegistry.ts`](../../src/gis/gisSourceRegistry.ts) and exposed via `GET /api/v1/gis/sources`.

| Source ID | Organization | Dataset | Official URL | Format / Method | Download Status | Provenance | Access Barrier |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SRC-SOI-DIST-26` | Survey of India | ABDB 26 District Boundaries | https://onlinemaps.surveyofindia.gov.in | `.shp` / geodatabase via portal login | `portal_login_required` | `MISSING` | Interactive Indian user/OTP portal login required |
| `SRC-APSAC-MANDAL-679` | APSAC (ITE&C Dept) | 679 Mandal Boundaries | https://apsac.ap.gov.in | ArcGIS REST / Web GIS | `departmental_portal_only` | `MISSING` | No public bulk GeoJSON endpoint |
| `SRC-AP-GAZETTE-2022` | AP Revenue Dept | G.O.Ms.No. 165–192 (Apr 2022) | https://ap.gov.in | Gazette PDFs (tabular) | `pending_acquisition` | `OFFICIAL_PENDING_VALIDATION` | Tabular PDF extraction required |
| `SRC-OSM-GEOFABRIK-ROADS` | OpenStreetMap / Geofabrik | Southern Zone Roads (ODbL 1.0) | https://download.geofabrik.de/asia/india/southern-zone.html | `.osm.pbf` / `.shp.zip` (~1.2 GB) | `clipping_required` | `MISSING` | Exceeds bundle size; requires AP clipping |
| `SRC-OSM-GEOFABRIK-RAIL` | OpenStreetMap / Geofabrik | Southern Zone Railways (ODbL 1.0) | https://download.geofabrik.de/asia/india/southern-zone.html | `.shp.zip` / `.gpkg.zip` | `clipping_required` | `MISSING` | Requires AP clipping & topology check |
| `SRC-APMB-PORTS` | AP Maritime Board | Maritime Ports Directory | https://apmaritime.in | Hub point coordinates | `acquired` (estimated) | `ESTIMATED` | Formal throughput/polygon CSV pending |
| `SRC-AAI-AIRPORTS` | Airports Authority of India | Commercial Airports | https://www.aai.aero | Hub point coordinates | `acquired` (estimated) | `ESTIMATED` | Partial hub coverage (2 hubs) |
| `SRC-APIIC-PARKS-SEZ` | APIIC | Industrial Parks & SEZs | https://apiic.in | Directory / hub centroids | `pending_acquisition` | `ESTIMATED` | Boundary polygons not bulk-downloadable |
| `SRC-APMARKFED-AMC` | AP Markfed / Agmarknet | Agricultural Market Yards | https://agrimarket.ap.gov.in | Portal directory | `pending_acquisition` | `MISSING` | Geocoded coordinates not yet acquired |
| `SRC-APWRD-WATER` | AP Water Resources / APSAC | Basins, Reservoirs & Canals | https://apsac.ap.gov.in | Web GIS | `departmental_portal_only` | `MISSING` | Departmental portal access required |
