# Spatial Significance & Diagnostics — Phase 3 Stage 5

**Modules:** `src/gis/spatialSignificance.ts`, `src/gis/spatialDiagnostics.ts`

## Permutation Testing
- Uses deterministic `Mulberry32` PRNG (`createSpatialRng(seed)`) and Fisher-Yates shuffling (`shuffleInPlace`).
- **Pseudo p-value:** $p = \frac{k + 1}{M + 1}$ where $k$ is the count of simulated statistics at least as extreme as observed and $M$ is `permutations` — strictly preventing $p = 0$.
- **Local Conditional Permutation:** Holds $x_i$ fixed while permuting the remaining $n - 1$ values.
- **Multiple-Testing Correction:** Benjamini-Hochberg (1995) step-up FDR adjustment (`benjaminiHochbergAdjust`) applied across all local Moran and $G_i^*$ tests.

## Eligibility Diagnostics (`runSpatialDiagnostics`)
Automatically blocks ineligible runs (`eligible: false`) with explicit `failureReasons` for:
- Missing/non-finite observations (`missingValueCount > 0`)
- Duplicate IDs (`duplicateIdCount > 0`)
- Constant variables (`isConstantVariable === true`)
- Fewer than 3 observations
- Invalid weight matrix dimensions, negative weights, zero $S_0$, or invalid row sums
