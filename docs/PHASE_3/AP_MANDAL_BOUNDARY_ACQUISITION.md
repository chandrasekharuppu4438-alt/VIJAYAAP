# Andhra Pradesh 679-Mandal Boundary Acquisition Report

## 1. Authoritative Target
- **Target Geography:** 679 statutory mandals across 26 districts per AP Reorganisation Gazette (G.O.Ms.No. 165–192, April 2022).
- **Primary Authoritative Source:** Andhra Pradesh Space Applications Centre (APSAC, `https://apsac.ap.gov.in`) and Survey of India sub-district ABDB.

## 2. Current Acquisition Status & Access Barrier
- **Download Status:** `departmental_portal_only` (geometry) / `pending_acquisition` (tabular Gazette master list).
- **Classification:** `MISSING` (`layer-admin-mandals-679`, `geometryAvailable: false`).
- **Strict Policy:** No synthetic mandal polygons or fabricated mandal names are generated. Existing baseline data discrepancy (680 reported mandals in `apDistricts.ts` vs 679 official) remains explicitly documented.

## 3. Verification Rules Upon Ingestion
- Every mandal feature must include a valid `districtId` or `parentId` matching one of the 26 districts in `AdministrativeHierarchyIndex`.
- Unmatched parent references prevent `administrativeRelationshipVerified` from becoming `true` and hold the dataset at `OFFICIAL_PENDING_VALIDATION`.
