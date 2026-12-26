# GIS & Spatial Economic Intelligence Validation Report

**Audited Files:** `/src/components/GisSpatialModule.tsx`, `/src/data/apDistricts.ts`, `/src/utils/analytics.ts`  
**Reference Blueprint:** Chapter 41 (GIS & Geospatial Economic Intelligence) & Chapter 23 (Spatial Graph Construction)

---

## 1. Map Geometry Verdict: Illustrative Schematic (Not Official Administrative Polygons)

The current 26-district choropleth map in `GisSpatialModule.tsx` renders hand-authored SVG polygon paths inside a planar `viewBox="0 0 800 770"` coordinate space.

- **What Works Well**:
  - All **26 current Andhra Pradesh districts** are represented with unique IDs (`srikakulam` through `tirupati`), canonical codes (`AP-SKL` through `AP-TPT`), regional groupings (`North Andhra`, `Coastal Andhra`, `Rayalaseema`), and visually recognizable macro-geography (NE coastal crescent from Srikakulam down to Tirupati and inland Rayalaseema).
  - Hover callouts, click-to-select propagation, zoom (`85%–145%`), dynamic sequential & risk legends, and layer toggles all work reliably with zero console or rendering errors.
- **What Is NOT Geographically Authoritative**:
  1. Polygons are **stylized schematic shapes**, not Survey of India / Andhra Pradesh Revenue Department `EPSG:4326` administrative boundaries.
  2. There is no Web Mercator (`EPSG:3857`) basemap, no coordinate readout (`lat/lon`), no scale bar, and no GeoJSON/Shapefile ingestion pipeline.
  3. Header subtitle states `EPSG:4326 Reference`, which is misleading because the SVG currently uses arbitrary pixel coordinates (`0–800 × 0–770`).

---

## 2. Spatial Adjacency & Contiguity Graph Verification

Executed automated symmetry and referential integrity check across all 26 districts:
- **Invalid Neighbor IDs**: `0` (all neighbor references resolve cleanly).
- **Asymmetric Edges**: `0` (100% undirected symmetry verified: if `A` borders `B`, `B` borders `A`).
- **Total Undirected Edges**: `53` (`S0 = 106` in Moran's I).
- **Real-World Topological Nuances to Verify Against Official GeoJSON**:
  - Confirm exact shared borders after the April 2022 reorganisation (e.g., whether `East Godavari` shares a border with `Kakinada` and `Konaseema` along the Godavari river channels, whether `Bapatla` borders `Krishna` across the Krishna river, and exact tri-junctions around `Palnadu–Nandyal–Prakasam` and `Annamayya–Tirupati–SPSR Nellore`).
  - Once official `ap_districts_26.geojson` is loaded, compute the contiguity matrix programmatically using `Shapely` / `libpysal` (`Queen` contiguity) rather than maintaining manual string arrays.

---

## 3. Infrastructure Hub Coordinates & Buffer Analysis Audit

- **Nodes Present (`AP_INFRASTRUCTURE_NODES`)**: 9 major hubs (Visakhapatnam & Gangavaram Ports, Kakinada Deep Water Port, Machilipatnam Port, Krishnapatnam Port, Sri City SEZ, Orvakal Node, Kopparthy Mega Hub, Vijayawada Airport, Tirupati Airport).
- **Missing Key Hubs from AP Infrastructure Context**: Bhogapuram International Airport (Vizianagaram), Visakhapatnam International Airport, Ramayapatnam Port (SPSR Nellore), Mulapeta/Bhavanapadu Port (Srikakulam), and Kurnool/Orvakal Airport.
- **Buffer Calculation Limitation (`GisSpatialModule.tsx:120–129`)**:
  - Uses planar Euclidean SVG pixel distance multiplied by a hardcoded scalar `1.25 km/px` (`Math.hypot(dx - hx, dy - hy) * 1.25`).
  - Because SVG polygons are schematic and not true-scale projected geometry, buffer catchment distances are **illustrative approximations**, not real geodesic or road-network travel distances.
  - **Chapter 41.4 Requirement**: Distance and area calculations must be performed in an appropriate projected CRS (e.g., **UTM Zone 44N — `EPSG:32644`** for Andhra Pradesh) or using PostGIS `ST_DWithin` on `geography` types, and upgraded to OSRM / OpenRouteService road-network travel times for true accessibility scoring.

---

## 4. Moran's I Spatial Autocorrelation Verification

- **Formula Verified**: Exact implementation of Global Moran's I in `computeMoransI()`.
- **Executed Outputs on Current Baseline**:
  - `DEI Score`: `I = +0.207` (Moderate positive spatial autocorrelation)
  - `GDDP Current`: `I = +0.097` (Near-random spatial dispersion)
  - `Composite Risk`: `I = +0.117` (Near-random spatial dispersion)
- **Missing Statistical Inference**: No Monte Carlo permutation p-value, Z-score, or Local Moran's I (LISA High-High / Low-Low cluster classification) is currently computed.

---

## 5. Recommended GIS Upgrade Path (Phase 3)

1. Acquire verified 26-district Andhra Pradesh administrative boundaries (`ap_districts_26.geojson`, `EPSG:4326`) from Survey of India / DataMeet / AP Government GIS portal and log source metadata + SHA-256 checksum in `datasets/metadata/`.
2. Integrate **Leaflet** or **MapLibre GL JS** alongside (or replacing) the schematic SVG canvas, keeping instant zero-latency rendering and interactive hover/click state.
3. Recompute district centroids, area (`EPSG:32644`), geodesic buffer distances, and Queen contiguity adjacency programmatically from the GeoJSON polygons.
4. Add Local Moran's I (LISA) cluster map layer and PNG/GeoJSON map export controls.
