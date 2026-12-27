# Data Quality Scorecard — Phase 2

Generated dynamically by `computeDataQualityScorecard()` (`src/ingestion/dataQualityEngine.ts`, served live at `GET /api/v1/data-quality/scorecard`).

*Disclaimer: `isOfficialCertification: false`. This scorecard measures internal technical completeness and provenance transparency, not official government certification.*

## Weighted Formula
$$\text{Domain Score} = 0.30 \times \text{Source Reliability} + 0.20 \times \text{Geography Coverage} + 0.25 \times \text{Missing-Data Score} + 0.25 \times \text{Validation Pass Rate}$$

- **Source Reliability (30%):** `OFFICIAL_VERIFIED = 100`, `DERIVED_FROM_OFFICIAL = 85`, `OFFICIAL_PENDING_VALIDATION = 65`, `ESTIMATED = 45`, `ILLUSTRATIVE = 30`, `MISSING = 0`.
- **Geography Coverage (20%):** Distinguishes 26-district (`districts/26`), original 13-district (`livestock/13`), and mandal (`mandals/679`) coverage.
- **Missing-Data Score (25%):** Penalizes non-finite fields, missing raw official files, back-casted series, and mismatched reference periods.
- **Validation Pass Rate (25%):** Reflects PCI formula match (`1/26`), GVA sum (`26/26`), mandal reconciliation (`680 vs 679`), and DAHD cross-source match.

## Verified Domain Classifications
- **District Economic Accounts (26 Districts, `2024–25`):** `ILLUSTRATIVE` (never `OFFICIAL_VERIFIED`)
- **Demographics & Workforce (26 Districts, `2011 Scale / Projected`):** `ESTIMATED`
- **Historical Livestock Census (13 Original Districts, `2007 vs 2019`):** `ILLUSTRATIVE`
- **13-to-26 District & Mandal Crosswalk (`2022–25`, G.O.Ms.No. 165–192):** `OFFICIAL_PENDING_VALIDATION`
- **District GeoJSON Polygons & Hubs (`2025`):** `ILLUSTRATIVE`
