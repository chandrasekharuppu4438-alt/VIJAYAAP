# Infrastructure & Supplementary GIS Data Acquisition Report

## 1. Supplementary Road & Railway Networks (OSM / Geofabrik)
- **Source:** Geofabrik India Southern Zone (`https://download.geofabrik.de/asia/india/southern-zone.html`).
- **License:** Open Database License (ODbL 1.0) — attribution required (`© OpenStreetMap contributors`).
- **Access Barrier:** The Southern Zone extract is ~536 MB (`.osm.pbf`) / ~1.2 GB (`.shp.zip`, `.gpkg.zip`), covering multiple southern states. It requires offline spatial clipping to Andhra Pradesh and conversion to GeoJSON before ingestion.
- **Provenance Rule:** `GisIngestionPipeline` strictly caps `osm_supplementary` datasets at `DERIVED_FROM_OFFICIAL` and never promotes them to `OFFICIAL_VERIFIED`.

## 2. Ports, Airports, Industrial Parks, Market Yards & Water Resources
- **Ports (`layer-ports-ap`) & Airports (`layer-airports-ap`) & SEZs (`layer-sezs-ap`):** Currently represented by `ESTIMATED` hub point coordinates in `AP_HUB_LATLNG` (`src/data/apGeoJson.ts`).
- **Industrial Parks (`layer-industrial-areas`), Market Yards (`layer-market-yards`), Water Resources (`layer-water-resources`):** Classified as `MISSING` pending bulk spatial exports from APIIC, AP Markfed/Agmarknet, and APWRD/APSAC.
