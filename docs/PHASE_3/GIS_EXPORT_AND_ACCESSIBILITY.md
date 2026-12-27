# GIS Export & Accessibility Guide

## Exports (`GisExportPanel`)
- **District Indicator CSV:** Exports all 26 districts with active indicator, selected period, unit, and provenance classification.
- **LISA / Gi* Spatial Statistics CSV:** Exports Local Moran's I, LISA cluster, FDR-adjusted p-value, Getis-Ord Gi* z-score, and classification when spatial statistics have been computed.
- **Provenance & Quality JSON:** Exports layer-level analytical quality scores, certification states, and missing evidence without internal server paths or restricted datasets.
- **Formula Injection Guard:** All CSV cells starting with `=`, `+`, `-`, or `@` are neutralized with a leading apostrophe (`'`).

## Accessibility
- **Accessible Table Mode:** Every thematic indicator can be toggled to a full keyboard-navigable HTML table (`Accessible Table` button in `GisAnalysisControls`) with click-to-select district rows.
- **Color-Blind Accessibility:** Okabe-Ito and sequential palettes avoid red-green-only distinctions.
