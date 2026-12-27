# Policy ROI & Counterfactual Methodology

- **Incentive Simulator (`src/utils/policyIncentiveEngine.ts`):** Models capital subsidy, SGST reimbursement PV, power/land relief, and skill grants across 5 strategic corridors (`vcic`, `cbic`, `hbic_re`, `coastal_aqua`, `tribal_agro`).
- **Counterfactual Guard (`evaluatePolicyRoiWithCounterfactual`):** Explicitly notes that empirical post-incentive impact is `UNAVAILABLE` and modelled NPV/IRR uplift is a scenario calculation, not causal proof of additionality.
