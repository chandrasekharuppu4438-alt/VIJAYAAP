# Digital Twin 2047 Scenario Methodology

## 1. Eight Deterministic Pathways (`DIGITAL_TWIN_SCENARIOS`)
1. `business_as_usual`
2. `accelerated_development`
3. `high_investment`
4. `agriculture_transformation`
5. `industrial_growth`
6. `green_growth`
7. `fiscal_constraint`
8. `custom`

## 2. Sectoral Reconciliation & Monte Carlo Uncertainty
- Sectoral GVA components (`agriGvaCr + industryGvaCr + servicesGvaCr`) reconcile strictly to simulated 2047 GDDP (`reconciledTotalCr`).
- Seeded Box-Muller Monte Carlo (`run2047ScenarioMonteCarlo`) perturbs industrial boost ($\sigma = 0.8\%$), agricultural boost ($\sigma = 0.6\%$), and population growth ($\sigma = 0.15\%$) to produce `P10`, `P50`, `P90` bands and one-at-a-time (OAT) sensitivity rankings.
- All outputs are conditional scenario simulations, not official forecasts.
