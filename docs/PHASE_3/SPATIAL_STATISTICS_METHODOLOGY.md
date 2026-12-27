# Spatial Statistics Methodology — Phase 3 Stage 5

**Modules:** `src/gis/spatialStats.ts`, `src/gis/spatialDiagnostics.ts`, `src/gis/spatialStatsTypes.ts`

## 1. Global Moran's I
$$I = \frac{n}{S_0} \frac{\sum_i \sum_j w_{ij}(x_i - \bar{x})(x_j - \bar{x})}{\sum_i (x_i - \bar{x})^2}$$
- **Null Expectation:** $E[I] = -\frac{1}{n-1}$
- **Variance & Z-Score:** Cliff & Ord (1981) randomization-assumption variance $Var(I)$ and $Z = (I - E[I]) / \sqrt{Var(I)}$.

## 2. Local Moran's I (LISA — Anselin 1995)
$$I_i = z_i \sum_j w_{ij} z_j, \quad z_i = \frac{x_i - \bar{x}}{s}$$
- **Clusters:** `HH` ($z_i \ge 0, L_i \ge 0$), `LL` ($z_i < 0, L_i < 0$), `HL` ($z_i \ge 0, L_i < 0$), `LH` ($z_i < 0, L_i \ge 0$), and `NS` (non-significant).
- A unit is **never** classified as `HH`/`LL`/`HL`/`LH` without passing significance testing (`<= alpha`).

## 3. Getis-Ord $G_i^*$ (Ord & Getis 1995)
$$G_i^* = \frac{\sum_j w_{ij} x_j - \bar{x} \sum_j w_{ij}}{s \sqrt{\frac{n \sum_j w_{ij}^2 - (\sum_j w_{ij})^2}{n - 1}}}$$
- **Distinction from $G_i$:** $G_i^*$ explicitly includes the focal unit self-weight $w_{ii} > 0$, whereas $G_i$ excludes $i$.

## 4. $N = 26$ District Limitation
With $N = 26$ districts, statistical power is limited; all spatial statistics are exploratory diagnostics and depend on the chosen spatial weights and illustrative baseline data quality.
