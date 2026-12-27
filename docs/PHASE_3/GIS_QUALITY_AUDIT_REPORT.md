# GIS Quality Audit Report (Baseline Portfolio)

## Portfolio Summary
- **Total Registered Layers:** 17
- **Officially Verified Layers:** 0 (Survey of India 26-district and APSAC 679-mandal boundaries remain pending official acquisition)
- **Missing / Failed Layers:** 6 (`layer-admin-mandals-679`, `layer-roads-osm`, `layer-railways-osm`, `layer-industrial-areas`, `layer-market-yards`, `layer-water-resources`)
- **Passed with Warnings:** 11 (`ILLUSTRATIVE` / `ESTIMATED` baseline layers — structurally valid GeoJSON, but lacking authoritative official boundaries and SHA-256 ingestion checksums)

## Key Disclosed Discrepancies
1. **680 vs 679 Mandal Count:** `apDistricts.ts` sums to 680 mandals vs 679 statutory mandals under AP Gazette G.O.Ms.No. 165–192 (Apr 2022).
2. **Synthetic District Polygons:** `layer-admin-districts-26` uses synthetic 8-vertex rings and remains classified `ILLUSTRATIVE` (`QUALITY_PASSED_WITH_WARNINGS`).
