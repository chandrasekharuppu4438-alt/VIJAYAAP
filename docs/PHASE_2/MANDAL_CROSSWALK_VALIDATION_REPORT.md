# Mandal Crosswalk Validation Report — Phase 2

- **Authoritative Legal Reference:** Andhra Pradesh Districts (Formation) Act, 1974 (Act No. 7 of 1974); Revenue (Lands-IV) Department final notifications **G.O.Ms.No. 165 to G.O.Ms.No. 192** (dated April 2, 2022), published in AP Extraordinary Gazette Nos. **472–497** (April 3, 2022, effective April 4, 2022), establishing **26 districts** and **679 mandals**.
- **Bundled Baseline:** `AP_DISTRICTS` (`src/data/apDistricts.ts`) and `DISTRICT_CROSSWALK` (`src/data/apSupplemental.ts`) both sum to **680 mandals** (`+1` above official `679`), and all 13 crosswalk rows carry `verificationStatus: 'Pending Gazette Verification'`.
- **Action:** Discrepancy is flagged by `boundary_consistency` in `computeDataQualityScorecard()` and displayed in `ExecutiveDashboard.tsx` until individual G.O. mandal lists are reconciled.
