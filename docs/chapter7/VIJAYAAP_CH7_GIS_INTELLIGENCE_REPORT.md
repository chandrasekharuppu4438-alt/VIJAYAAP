# VIJAYAAP — Chapter 7 GIS & Spatial Economic Intelligence Report

**Release:** `VIJAYAAP-Chapter-7-Enhancement-1.0`  
**Engine & Map Modules:** `ch7/engines/livestockAndGisEngine.ts`, `ch7/web/components/ChoroplethMap26.tsx`, `GET /api/ch7/gis`, `GET /api/ch7/gis/geojson/26-districts`  
**Coordinate Reference System:** `EPSG:4326 (WGS84)` | **Bounding Box:** `[76.774, 12.699, 84.722, 19.167]`  
**Data Classification:** `DATA: OFFICIAL OR DERIVED WITH PROVENANCE`

---

## 1. Authentic Spatial Layer Governance & Boundary Verification

Chapter 7 strictly distinguishes verified polygon geometries from administrative directories and refuses to fabricate missing geometries:

| Layer | Classification | Feature / Record Count | Geodesic Area (km²) | Governance & Coverage Status |
|---|---|---:|---:|---|
| **AP 26 Districts (Dissolved EPSG:4326)** | `OFFICIAL_BOUNDARY_POLYGON` | 26 MultiPolygons | `163,888.46` | 39 raw parts dissolved cleanly into 26 canonical districts; `allRingsClosed: true`; `allCoordsWithinApBounds: true`. |
| **AP 13 Historical Districts (Pre-2022)** | `HISTORICAL_BOUNDARY_POLYGON` | 13 Polygons / MultiPolygons | Exact spherical geodesic areas computed | Preserved exclusively for 20th Livestock Census (2019) density & historical spatial baselines. |
| **AP Sub-District Polygons (Open Historical)** | `HISTORICAL_BOUNDARY_POLYGON` | 670 Polygons | Verified | Open sub-district geometries; missing 9 vs 2022 Gazette and 18 vs active post-2025 LGD list. |
| **April-2022 Gazette Mandals Directory** | `VERSIONED_ADMIN_DIRECTORY_NO_POLYGONS` | 679 Mandals | N/A | Authoritative April-2022 reorganization Gazette reference count across 26 districts. |
| **Active Post-2025 LGD Mandals Directory** | `VERSIONED_ADMIN_DIRECTORY_NO_POLYGONS` | 688 Mandals | N/A | Includes post-2025 reorganization updates tracked separately (Markapuram LGD `790` — 21 mandals; Polavaram LGD `791` — 12 mandals). |
| **Active LGD Villages Directory** | `VERSIONED_ADMIN_DIRECTORY_NO_POLYGONS` | 17,954 Villages | N/A | Mapped by LGD code to parent mandal & district (`villageBoundaryGeometryAvailable: false`); village cadastral polygons await APSAC access. |

---

## 2. Explicit Anti-Fabrication Controls for Missing Urban Mandal & Village Polygons

- **Separately Versioned Mandal Counts:** Chapter 7 explicitly separates `679` April-2022 Gazette mandals from `688` active post-2025 LGD mandals (`670` open polygons available).
- **18 Missing Urban Mandal Polygons NOT Fabricated:** The `9` urban mandal splits missing relative to the 2022 Gazette and `18` missing relative to the 688 active LGD directory are explicitly marked `UNAVAILABLE_PENDING_APSAC_SHAPEFILES`. No synthetic polygons are drawn or interpolated.
- **17,954 LGD Villages Distinguished from Polygon Layers:** Village records enable verified settlement-density analytics (villages per `100 km²`, e.g., Alluri Sitharama Raju `3,311` villages across `12,731.08 km²` vs Visakhapatnam `165` villages across `994.83 km²`) while clearly disclosing `villageBoundaryGeometryAvailable: false`.

---

## 3. Spatial Economic Heatmaps & Interactive 26-District Map (`ChoroplethMap26.tsx`)

The unified Chapter 7 UI renders an authentic **EPSG:4326 equirectangular-projected SVG choropleth map** (`ch7/web/components/ChoroplethMap26.tsx`) built directly from simplified polygon rings extracted from `ch6/data/cleaned/ap_26_districts_dissolved_epsg4326.geojson` (zero hand-drawn or approximate polygons).

Users can interactively switch choropleth metrics and click any of the 26 districts to inspect verified provenance and metrics:
1. **Verified FY 2023–24 GDDP (₹ Cr)** — Highlights coastal concentration (`₹1,14,859 Cr` Visakhapatnam, `₹85,892 Cr` NTR, `₹81,619 Cr` Tirupati).
2. **Verified Per Capita GDP (₹)** — Highlights `3.43x` max-to-min income spread (`₹5,45,588` Visakhapatnam vs `₹1,59,029` Srikakulam).
3. **Verified Economic Density (₹ Cr/km²)** — Highlights extreme agglomeration (`₹115.46 Cr/km²` Visakhapatnam, `₹28.17 Cr/km²` Guntur, `₹27.73 Cr/km²` West Godavari vs `₹1.34 Cr/km²` Alluri Sitharama Raju).
4. **Heuristic Investment Priority Index (/100)** — Visually overlays the 10-factor decision-support score with explicit heuristic disclosure.

---

## 4. Regional Spatial Gap Diagnostics

| Region | Districts | Geodesic Area (km²) | Economic Density (₹ Cr/km²) | Weighted PCI (₹) | LGD Villages | Spatial Diagnostic |
|---|---:|---:|---:|---:|---:|---|
| **Coastal Andhra** | 12 | 62,716.94 | `11.63` | ₹2,83,743 | 5,410 | Highest economic density and deltaic corridor concentration (`51.29%` of state GDDP). |
| **North Andhra** | 6 | 29,774.32 | `9.15` | ₹2,61,845 | 7,638 | Extreme dualism: Visakhapatnam (`₹115.46 Cr/km²`) borders Alluri Sitharama Raju (`₹1.34 Cr/km²`, `3,311` tribal/rural villages). |
| **Rayalaseema** | 8 | 71,397.20 | `5.89` | ₹2,45,000 | 4,906 | Largest land area (`43.6%` of state); Tirupati (`₹3,45,792` PCI) contrasts with Nandyal/Annamayya (`~₹2.0L` PCI) and extensive renewable/livestock land endowments. |
