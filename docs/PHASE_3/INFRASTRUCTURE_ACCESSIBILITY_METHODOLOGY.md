# Infrastructure Accessibility Methodology — Phase 3 Stage 6

**Modules:** `src/gis/accessibilityEngine.ts`, `src/gis/serviceAreas.ts`, `src/gis/accessibilityDiagnostics.ts`

## 1. Distance Methods
- **Straight-Line Proximity (`straight-line-haversine`):** Great-circle Haversine distance in km (`R = 6,371.0088 km`), explicitly labeled as geographic proximity, **not** road travel distance.
- **Network Shortest Path (`network-shortest-path`):** Binary min-heap Dijkstra shortest path over a validated `SpatialNetworkGraph`.
- **Travel Time (`travel-time`):** Computed **only** when every edge in the supplied graph has validated `travelTimeMinutes`; road speeds are never invented.

## 2. Accessibility Score Formula
$$\text{Normalized Score}(d) = \max\left(0, \min\left(100, 100 \times \left(1 - \frac{d_{\text{km}}}{T_{\max}}\right)\right)\right)$$
- **Default Analytical Baseline Weights (Assumptions, Configurable):** `ports: 0.40`, `airports: 0.30`, `sezs: 0.20`, `industrial-hubs: 0.10`, `T_max = 250 km`.
- **Provisional / Unavailable Classification:** Districts are marked `provisional` when using `ESTIMATED` hub coordinates or when categories are missing, and `unavailable` (`null` score) when no facilities exist.

## 3. Service Areas
Returns numerical coverage counts and percentages (`coveredLocations / totalLocations`) without generating fake service-area polygons.
