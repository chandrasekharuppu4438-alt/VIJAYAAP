# District PCI Reconciliation Report — Phase 2

**Formula Tested:** `Implied PCI (INR) = (NDDP_Current_Cr * 100) / Population_Lakhs`

- **Matched within ±1%:** **1 / 26** (`srikakulam`: reported `180,100` vs implied `180,100`, `0.00%` delta)
- **Mismatched (>1%):** **25 / 26** (e.g., `visakhapatnam`: reported `421,800` vs implied `529,121` [`-20.28%`]; `kakinada`: `312,400` vs `363,958` [`-14.17%`]).
- **Root Cause:** `populationLakhs` (`497.99` Lakhs total) reflects ~2011 Census scale while `nddpCurrentCr` and `perCapitaIncomeRs` are 2024–25 analytical baselines. Per Phase 2 rules, unverified numbers were **not** silently altered; the full 26-row reconciliation is exposed live via `GET /api/v1/data-quality/scorecard`.
