# GIS Quality Scoring Methodology

All quality scores produced by [`src/gis/qualityScoring.ts`](../../src/gis/qualityScoring.ts) are **internal analytical assessments** (`isAnalyticalAssessment: true`, `isOfficialGovernmentCertification: false`) and never constitute official government certification.

## Default Analytical Weights (Configurable, Sum = 1.0)
| Dimension | Weight | Missing-Data Rule |
| :--- | :---: | :--- |
| Source Reliability | 20% | `MISSING` = 0, `ILLUSTRATIVE` = 25, `ESTIMATED` = 45, `OFFICIAL_PENDING_VALIDATION` = 60, `DERIVED_FROM_OFFICIAL` = 75, `OFFICIAL_VERIFIED` = 100 |
| Geometry Validity | 20% | Missing geometry scores **0**; structural-only scores 70; authoritative verified scores 100 |
| Attribute Completeness | 15% | Un-evaluated / missing features score **0** |
| Administrative Consistency | 15% | Proportional to verified district (26) / mandal (679) coverage |
| Geographic Coverage | 10% | Missing geometry scores **0** |
| Temporal Freshness | 10% | Based on `lastUpdatedDate` age (<=2y: 100, <=5y: 70, <=10y: 45) |
| Ingestion Integrity | 10% | Missing geometry scores **0**; checks SHA-256, data version, and source evidence |
