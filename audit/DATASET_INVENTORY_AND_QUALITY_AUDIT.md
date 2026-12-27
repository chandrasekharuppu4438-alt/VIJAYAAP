# Dataset Inventory and Quality Audit — AP Economic Intelligence AI

**Audit Date:** 2026-12-27  
**Inspected Files:** `src/data/apDistricts.ts`, `src/data/apSupplemental.ts`, `src/data/apGeoJson.ts`

1. **No Official Raw Files or Checksums:** `DATA_SOURCE_REGISTRY` (`DS-001`–`DS-008`) has `ILLUSTRATIVE_BASELINE` (`DS-001`, `DS-004`, `DS-005`) and `PENDING_INGESTION` (`DS-002`, `DS-003`, `DS-006`, `DS-007`, `DS-008`) statuses with no raw files, URLs, or SHA-256 checksums.
2. **26-District Economic Baselines (`apDistricts.ts`):**
   - Aggregates: `populationLakhs` = `497.99` (~2011 Census scale paired with 2024–25 GDDP), `areaSqKm` = `162,964` km², `mandals` = `680` (vs `679` official), `gddpCurrentCr` = `1,682,420` Cr, `gddpConstantCr` = `1,080,280` Cr, `nddpCurrentCr` = `1,514,175` Cr.
   - Uniform Ratios: `nddpCurrentCr / gddpCurrentCr` is flat `0.8999`–`0.9001`; `gddpConstantCr / gddpCurrentCr` is flat `0.6413`–`0.6433`; 2019–2024 history is back-casted via `buildHistory()`.
   - **PCI Identity Mismatch:** **25 of 26 districts** diverge >1% between `perCapitaIncomeRs` and `(nddpCurrentCr * 100) / populationLakhs` (only `srikakulam` matches at `180,100`).
3. **Historical Livestock (`HISTORICAL_LIVESTOCK_13`):** Preserves 13 original districts without disaggregation (`15,600,500` in 2007 → `14,072,700` in 2019; CAGR `-0.86%`), but 2019 totals (`14.07M`) diverge from official 20th Livestock Census AP totals (~`10.82M`).
4. **13-to-26 Crosswalk (`DISTRICT_CROSSWALK`):** 13 rows summing to `680` mandals (`+1` over official `679`), all marked `'Pending Gazette Verification'`.
5. **Policies & Hubs:** `AP_POLICIES` (6 entries) and `AP_INFRASTRUCTURE_NODES` (9 entries) lack official G.O. numbers, dates, or source URLs.
