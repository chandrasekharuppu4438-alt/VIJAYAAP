# VIJAYAAP — Chapter 8 Economic Model & Calculation Validation Report

**Audit Phase:** Chapter 8 — Independent Validation, Integration & Release Engineering  
**Audit Harness:** `ch8/scripts/independentDataAndEconAudit.ts` & `ch8/tests/chapter8.validation.test.ts`  
**Audit Classification:** **`PASS`** (reproducible with documented horizon & rounding conventions)

---

## 1. Macroeconomic & Spatial Metrics Independent Reproduction

| Metric | Independent First-Principles Formula | Independent Value | Chapter 7 Engine Value | Exact Match |
|---|---|---:|---:|---|
| FY 2023–24 26-District Total GDDP | $\sum_{i=1}^{26} \text{GDDP}_i$ | `₹14,22,096 Cr` | `₹14,22,096 Cr` | **PASS (0 Cr diff)** |
| Weighted State Average PCI | $(\sum \text{GDDP}_i \times 100) / \sum \text{Pop}_i$ | `₹2,66,995` | `₹2,66,995` | **PASS (₹0 diff)** |
| PCI Max / Min Spread Ratio | $\max(\text{PCI}) / \min(\text{PCI}) = 545,588 / 159,029$ | `3.43x` | `3.43x` | **PASS (Exact)** |
| District PCI Gini Coefficient | $\frac{\sum_i \sum_j |x_i - x_j|}{2 n^2 \bar{x}}$ | `0.172` (`0.1716`) | `0.1716` | **PASS (Exact)** |
| Regional Output Shares | Coastal / Rayalaseema / North Andhra | `51.29%` / `29.55%` / `19.16%` | `51.29%` / `29.55%` / `19.16%` | **PASS (Exact)** |
| 2019 13-District Livestock Sum | $\sum_{j=1}^{13} (\text{Cattle}+\text{Buffalo}+\text{Sheep}+\text{Goat})$ | `33,968,690` | `33,968,690` | **PASS (0 head diff)** |
| 2007–2019 State Species CAGRs | $(V_{2019}/V_{2007})^{1/12}-1$ | Cattle `-1.43%`, Buffalo `-2.31%`, Sheep `+3.13%`, Goat `+1.14%` | Identical | **PASS (Exact)** |

---

## 2. Transparent 10-Factor Heuristic Investment Prioritization Verification

> **Governance Reminder:** The District Investment Priority Index, Sector Opportunity Index, and 26×7 (`182`-cell) Matrix are **heuristic decision-support scores** (`HEURISTIC_DECISION_SUPPORT_INDEX_NOT_OFFICIAL_GOVT_RANKING`) and are **NOT** official Government of Andhra Pradesh rankings.

- **Weight Sum Audit:** All 10 weights (`14 + 12 + 12 + 10 + 10 + 10 + 10 + 8 + 7 + 7`) sum to **`100%`** exactly.
- **Per-District Weighted Sum Audit (`26/26` districts):**
  - `24/26` districts match unrounded weighted summation within `±0.1` index points.
  - **Documented Rounding Drift (`0.2` pts on 2 districts):** Kakinada (`52.5` engine vs `52.3` unrounded sum) and Nandyal (`39.7` engine vs `39.5` unrounded sum). Root cause: `investmentPrioritizationEngine.ts` rounds each of the 10 individual `weightedContribution` terms to 1 decimal place before summing (`round1(score * weight / 100)`), which can accumulate up to `±0.2` points relative to summing unrounded products and rounding once. Neither district's rank or priority tier changes.
- **Matrix & Corridor Coverage:** `26 × 7 = 182` district-sector cells and `5` spatial corridors verified with explicit data-reliability scores (`54`–`76 / 100`).

---

## 3. Conditional Scenario Modelling, Synthetic Fixture & Horizon Convention Audit

> **Governance Reminder:** All 2034 and 2047 scenario outputs are **conditional illustrative constant-price (FY 2023–24 INR) calculations** — **NOT** guaranteed or causal economic forecasts.

### A. Independent Synthetic Fixture Verification (`ch8/tests/chapter8.validation.test.ts`)
Tested `runInvestmentScenarioModel` against an isolated synthetic district (`Test Alpha`, Base Output `₹10,000 Cr`, `10.0%` real CAGR, `₹1,000 Cr` capital investment over 5 years, `1.0x` productivity):
- **2034 Baseline Without Intervention ($t = 2034 - 2024 = 10$ yrs):** $10,000 \times 1.10^{10} = \mathbf{₹25,937\text{ Cr}}$ — **EXACT MATCH**.
- **2047 Baseline Without Intervention ($t = 2047 - 2024 = 23$ yrs):** $10,000 \times 1.10^{23} = \mathbf{₹89,543\text{ Cr}}$ — **EXACT MATCH**.
- **Incremental Capital Contribution:** Monotonically positive and compounding (`2047 > 2034 > 0`).

### B. Statewide Benchmark Reconciliation & Documented Horizon Convention Difference
- **Scenario Modelling Engine (`scenarioModellingEngine.ts`):** Uses FY 2023–24 end-year `START_YEAR = 2024`, yielding $t = 10$ compounding years to 2034 (`₹30,13,815 Cr` no-intervention baseline at `7.8%` = $1,422,096 \times 1.078^{10}$, exact match) and $t = 23$ compounding years to 2047 (`₹80,01,297 Cr` = $1,422,096 \times 1.078^{23}$, exact match to Chapter 6's `₹80.01 lakh Cr` Vision 2047 baseline).
- **Documented Difference vs District Profile Static Anchors (`districtIntelligenceEngine.ts`):** The static `conditionalForecasts` convenience field inside `District26Profile` uses $t = 11$ (`2023→2034`) and $t = 24$ (`2023→2047`) with tier adjustments (`+0.35 pp` Frontrunner, `-0.25 pp` Catch-Up). Both conventions are mathematically valid constant-price compound trajectories (representing FY-end 2024 vs FY-start 2023 base indexing), and documenting this 1-year base-index convention prevents analyst confusion when comparing static district cards against interactive Scenario Lab trajectories.

### C. Monotonicity, Uncertainty Bounds & 5-Case Sensitivity
- Verified byte-identical reproducibility across repeated runs.
- Verified strict ordering `Conservative < Baseline < Optimistic` at both 2034 (`₹26.06L < ₹30.31L < ₹37.83L Cr`) and 2047 (`₹56.98L < ₹80.49L < ₹133.79L Cr`).
- Verified uncertainty bands (`±12%–18%` at 2034; `±24%–35%` at 2047) and all 5 sensitivity cases (`±1.5 pp` CAGR, `±20%` capital productivity, base case).
