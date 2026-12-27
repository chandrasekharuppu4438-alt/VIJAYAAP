# GIS Visualization Guide (Phase 3 — Stage 10)

The GIS workspace ([`src/components/GisSpatialModule.tsx`](../../src/components/GisSpatialModule.tsx)) integrates 7 modular visualization components under `src/components/gis/`:

1. **`GisMetricSelector`:** Switch across 9 indicators (`DEI`, `GDDP`, `NDDP`, `PCI`, `Agriculture`, `Livestock`, `Accessibility`, `Investment`, `Risk`) and 6 thematic modes (`Choropleth`, `Graduated Symbols`, `LISA Clusters`, `Getis-Ord Gi* Hotspots`, `Accessibility`, `Data Quality`).
2. **`GisTimeSelector`:** Switches historical periods (`2019-20` to `2024-25`) exclusively for indicators with dated series (`GDDP` back-casted illustrative series); disables interpolation for single-period indicators.
3. **`GisMapWorkspace`:** Displays map title, source, unit, provenance badge, unavailable-indicator banners, and a keyboard-accessible **Accessible Table** toggle.
4. **`GisMapLegend`:** Color-blind safe sequential and categorical legends with explicit `Unavailable / N/A` swatches.
5. **`GisDistrictDetails`:** Shows selected district indicators, LISA/Gi* values, straight-line infrastructure proximity, quality score, and explicit explanation of why 679-mandal drill-down geometry is unavailable.
6. **`GisAnalysisControls` & `GisExportPanel`:** Syncs LISA/Gi* statistics and exports formula-sanitized CSVs and provenance/quality JSON.
