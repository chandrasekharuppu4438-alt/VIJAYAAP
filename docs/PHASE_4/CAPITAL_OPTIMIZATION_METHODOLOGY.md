# Capital Optimization Methodology

- **KKT Budget Allocator (`src/utils/budgetOptimizer.ts`):** Allocates `totalBudgetCr` across 26 districts under `minDistrictSharePct`, `maxDistrictSharePct`, and `lockedAllocations` constraints, generating a Pareto frontier across equity weights.
- **Portfolio Optimizer (`src/utils/portfolioOptimizer.ts`):** Solves bounded-simplex Markowitz/CVaR weights across `AP_FLAGSHIP_DEAL_SLATE` under `maxSingleDealPct` caps.
- **Governance:** Modelled allocations are decision-support recommendations, not approved government budgets.
