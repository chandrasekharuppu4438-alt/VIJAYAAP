# GIS Certification Policy

The platform assigns one of 7 explicit certification states (`GisCertificationState`):
- `NOT_ASSESSED`
- `ASSESSMENT_IN_PROGRESS`
- `QUALITY_PASSED`
- `QUALITY_PASSED_WITH_WARNINGS`
- `QUALITY_FAILED`
- `OFFICIAL_VERIFICATION_PENDING`
- `OFFICIALLY_VERIFIED`

## Non-Negotiable Promotion Rule
A high numerical score **never** promotes a dataset to `OFFICIALLY_VERIFIED`. `OFFICIALLY_VERIFIED` is issued **only** when all of the following hold simultaneously:
1. `dataClassification === 'OFFICIAL_VERIFIED'`
2. Explicit Admin official provenance attestation (`officialProvenanceVerified === true`)
3. Valid 64-character SHA-256 checksum recorded
4. Authoritative boundary verification (`authoritativeBoundaryVerified === true`)
5. Administrative hierarchy consistency (`consistent === true`)
