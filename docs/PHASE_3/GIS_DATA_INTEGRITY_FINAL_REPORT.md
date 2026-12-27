# GIS Data Integrity Final Report (Stage 12)

Audit of all 17 registered GIS layers (`GIS_LAYER_REGISTRY`):

| Classification | Count | Layers |
| :--- | :---: | :--- |
| `OFFICIAL_VERIFIED` | **0** | None (external Survey of India / APSAC downloads pending) |
| `OFFICIAL_PENDING_VALIDATION` | **0** | — |
| `DERIVED_FROM_OFFICIAL` | **0** | — |
| `ESTIMATED` | **4** | `layer-ports-ap`, `layer-airports-ap`, `layer-sezs-ap`, `layer-infra-accessibility` |
| `ILLUSTRATIVE` | **7** | `layer-admin-districts-26`, `layer-district-centroids-26`, `layer-agriculture-gva`, `layer-livestock-13`, `layer-population-26`, `layer-economic-indicators`, `layer-risk-vulnerability` |
| `MISSING` | **6** | `layer-admin-mandals-679`, `layer-roads-osm`, `layer-railways-osm`, `layer-industrial-areas`, `layer-market-yards`, `layer-water-resources` |

## Integrity Guarantees Verified
- Built-in 26-district polygons remain `ILLUSTRATIVE` (synthetic 8-vertex rings).
- 679 mandal polygons remain `MISSING` with zero synthetic mandal geometry generated.
- The `680` (baseline) vs `679` (AP Gazette) mandal discrepancy remains explicitly surfaced.
- Missing road/rail networks block `network-shortest-path` and `travel-time` with `HTTP 422`.
- 26-district livestock values remain `null` / `UNAVAILABLE` (not disaggregated from 13-district census).
