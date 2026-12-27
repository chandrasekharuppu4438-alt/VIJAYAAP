# GIS Dashboard User Guide — Phase 3 Stage 7

**Workspace:** `GIS & Spatial Map` (`src/components/GisSpatialModule.tsx`)

1. **Spatial Choropleth & Buffers:** Interactive Leaflet `EPSG:4326` map (illustrative 8-vertex rings) with 7 indicators, 9 hub markers, geodesic Haversine km buffers, runtime `.geojson` upload, and schematic contiguity toggle.
2. **Spatial Stats (Moran/LISA/Gi*):** Select indicator, spatial weights (`knn`, `distance-band`, `inverse-distance`), permutation count (`199–999`), and significance threshold (`α`) to inspect Global Moran's I, LISA clusters (`HH`/`LL`/`HL`/`LH`/`NS`), and Getis-Ord Gi* hotspots with Benjamini-Hochberg FDR p-values.
3. **Accessibility:** Adjust Ports/Airports/SEZs weights to compute provisional straight-line Haversine accessibility rankings and nearest-port distances.
4. **Layers & Diagnostics:** Inspect all 17 registered GIS layers (filtered by availability & administrative level), missing mandal/road/rail counts, and active data-quality warnings.
5. **Freight Gravity & Port Network:** Existing `LogisticsNetworkPanel` corridor optimizer.
