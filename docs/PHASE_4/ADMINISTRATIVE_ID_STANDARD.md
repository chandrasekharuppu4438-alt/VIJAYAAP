# Administrative Identifier Standard

Defined in [`src/data/unified/administrativeStandard.ts`](../../src/data/unified/administrativeStandard.ts):

- **State:** `state-ap` (`AP`, Andhra Pradesh)
- **26 Current Districts:** Canonical slugs (`visakhapatnam`, `ntr`, `alluri-sitharama-raju`, etc.) matching `AP_DISTRICTS` and `defaultAdministrativeHierarchy`, with alias resolution (`resolveCanonicalDistrictId`).
- **13 Historical Pre-2022 Districts:** `old-srikakulam` ... `old-chittoor` with `disaggregationSupported: false`.
- **679 Statutory Mandals:** `CANONICAL_MANDALS_VERIFIED` remains empty (`0` records) until authoritative AP Gazette / APSAC mandal records are acquired. Baseline `apDistricts.ts` sums to **680** vs **679** official (`MANDAL_BENCHMARK_DISCREPANCY`).
