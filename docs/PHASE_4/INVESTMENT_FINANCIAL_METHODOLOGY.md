# Investment Financial Methodology

- **Nominal vs Real (Fisher Equation):** `computeNominalVsRealProjectMetrics` converts nominal discount rate $r_{\text{nom}}$ to real discount rate $r_{\text{real}} = \frac{1 + r_{\text{nom}}}{1 + \pi} - 1$ for explicit inflation $\pi$.
- **Downside Stress:** Evaluates `-15%` revenue and `+10%` opex shock alongside seeded Monte Carlo NPV distributions.
- **Disclosure:** All project cash flows are assumption-driven screening outputs, not guaranteed returns.
