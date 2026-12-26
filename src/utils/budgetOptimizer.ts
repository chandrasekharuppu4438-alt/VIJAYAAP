import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';

export type AllocationStrategy =
  | 'balanced_pareto'
  | 'growth_frontier'
  | 'regional_convergence'
  | 'corridor_catalyst';

export interface BudgetOptimizationInput {
  totalBudgetCr: number;
  strategy: AllocationStrategy;
  /** 0 = pure GDDP efficiency, 1 = maximum regional equity / Gini compression */
  equityWeight: number;
  /** Minimum budget share per district (%) */
  minDistrictSharePct?: number;
  /** Maximum budget share per district (%) */
  maxDistrictSharePct?: number;
  /** Optional user-locked fixed district budgets in Rs Crore */
  lockedAllocations?: Record<string, number>;
}

export interface DistrictAllocationResult {
  districtId: string;
  districtName: string;
  region: RegionName;
  corridorTag: string;
  devClass: string;
  deiScore: number;
  baselineGddpCr: number;
  baselinePciRs: number;
  allocatedCr: number;
  budgetSharePct: number;
  locked: boolean;
  projected5YrDeltaGddpCr: number;
  benefitCostRatio: number;
  projectedPciUpliftRs: number;
  projectedPciUpliftPct: number;
  estimatedJobs: number;
  marginalReturn: number;
}

export interface RegionalAllocationSummary {
  region: RegionName;
  districtCount: number;
  baselineGddpSharePct: number;
  allocatedCr: number;
  budgetSharePct: number;
  projected5YrDeltaGddpCr: number;
  avgBcr: number;
  estimatedJobs: number;
}

export interface ParetoFrontierPoint {
  equityWeight: number;
  equityWeightPct: number;
  incrementalGddpCr: number;
  postGini: number;
  giniReductionBps: number;
  avgBcr: number;
  estimatedJobs: number;
}

export interface BudgetOptimizationResult {
  totalBudgetCr: number;
  strategy: AllocationStrategy;
  effectiveEquityWeight: number;
  totalIncrementalGddpCr: number;
  portfolioBcr: number;
  totalEstimatedJobs: number;
  baselinePciGini: number;
  postAllocationPciGini: number;
  giniReductionBps: number;
  topToBottomPciRatioBefore: number;
  topToBottomPciRatioAfter: number;
  allocations: DistrictAllocationResult[];
  regionalSummary: RegionalAllocationSummary[];
  paretoFrontier: ParetoFrontierPoint[];
}

const ALPHA = 0.68; // Strictly concave diminishing-returns elasticity exponent (0 < alpha < 1)

/**
 * Computes population-weighted Gini coefficient across Andhra Pradesh districts.
 * Returns a value in [0, 1], where 0 is perfect equality across districts.
 */
export function computePopulationWeightedGini(
  entries: Array<{ pciRs: number; populationLakhs: number }>
): number {
  const valid = entries
    .filter((e) => e.pciRs > 0 && e.populationLakhs > 0)
    .sort((a, b) => a.pciRs - b.pciRs);
  if (valid.length < 2) return 0;

  const totalPop = valid.reduce((s, e) => s + e.populationLakhs, 0);
  const totalIncome = valid.reduce((s, e) => s + e.pciRs * e.populationLakhs, 0);
  if (totalPop <= 0 || totalIncome <= 0) return 0;

  // Exact discrete trapezoidal Lorenz area
  let cumPopPrev = 0;
  let cumIncPrev = 0;
  let lorenzArea = 0;

  for (const e of valid) {
    const popShare = e.populationLakhs / totalPop;
    const incShare = (e.pciRs * e.populationLakhs) / totalIncome;
    const cumPopNext = cumPopPrev + popShare;
    const cumIncNext = cumIncPrev + incShare;
    lorenzArea += popShare * ((cumIncPrev + cumIncNext) / 2);
    cumPopPrev = cumPopNext;
    cumIncPrev = cumIncNext;
  }

  const gini = Math.max(0, Math.min(1, 1 - 2 * lorenzArea));
  return Number(gini.toFixed(4));
}

function getEffectiveEquityWeight(strategy: AllocationStrategy, rawEquityWeight: number): number {
  const clamped = Math.max(0, Math.min(1, rawEquityWeight));
  if (strategy === 'growth_frontier') return 0.08;
  if (strategy === 'regional_convergence') return 0.88;
  if (strategy === 'corridor_catalyst') return 0.22;
  return clamped;
}

interface DistrictOptimizationCoeff {
  item: ComputedDistrictAnalytics;
  /** Concave productivity constant A_i in ΔGDDP_i(x) = A_i * x^ALPHA */
  prodA: number;
  /** Corridor multiplier boost for corridor_catalyst preset */
  corridorBoost: number;
  /** Equity priority multiplier inversely proportional to PCI and DEI */
  equityFactor: number;
  /** Jobs per Rs 1 Crore invested (higher in labor-intensive / agri-processing & MSME districts) */
  jobsPerCrore: number;
}

function buildDistrictCoefficients(
  analytics: ComputedDistrictAnalytics[]
): DistrictOptimizationCoeff[] {
  const avgPci =
    analytics.reduce((s, a) => s + a.district.perCapitaIncomeRs, 0) / Math.max(1, analytics.length);

  return analytics.map((a) => {
    const d = a.district;
    // Scale reference anchors diminishing returns to local economic absorption capacity
    const absorptionScale = Math.max(220, d.gddpCurrentCr * 0.014);
    // Productivity multiplier (1.28 to 2.35 at absorptionScale) driven by infra, port/rail, diversification & growth momentum
    const infraFactor = (a.dimScores.infrastructure / 100) * 0.42;
    const accessFactor = (d.portRailAccessScore / 100) * 0.34;
    const growthFactor = Math.min(0.32, (d.realGrowthPct / 12) * 0.28);
    const diversFactor = (a.diversificationScore / 100) * 0.2;
    const riskDampener = 1 - (a.compositeRiskScore / 100) * 0.14;

    const unitBcrAtScale = (1.32 + infraFactor + accessFactor + growthFactor + diversFactor) * riskDampener;
    // ΔGDDP(x) = unitBcrAtScale * scale^(1 - ALPHA) * x^ALPHA
    const prodA = unitBcrAtScale * Math.pow(absorptionScale, 1 - ALPHA);

    const hasMajorCorridor =
      /VCIC|CBIC|HBIC|Port|SEZ|Smart/i.test(d.corridorTag) || d.portRailAccessScore >= 72;
    const corridorBoost = hasMajorCorridor ? 1.38 : 0.92;

    const pciGap = Math.max(0.55, Math.min(2.3, avgPci / Math.max(50_000, d.perCapitaIncomeRs)));
    const deiGap = Math.max(0.7, Math.min(1.85, (105 - a.deiScore) / 48));
    const equityFactor = Math.pow(pciGap, 0.85) * Math.pow(deiGap, 0.55);

    // Direct + indirect 5-year jobs per Rs 1 Cr CAPEX (higher in labor-intensive agri-value & MSME districts)
    const jobsPerCrore = Number(
      (
        10.5 +
        (d.agricultureSharePct / 100) * 8.5 +
        (d.msmeDensityScore / 100) * 5.2 +
        (1 - d.urbanisationPct / 100) * 3.1
      ).toFixed(2)
    );

    return {
      item: a,
      prodA,
      corridorBoost,
      equityFactor,
      jobsPerCrore,
    };
  });
}

/**
 * Exact Continuous Concave KKT / Water-Filling Solver:
 * Maximizes Σ_i W_i * A_i * x_i^ALPHA subject to Σ_i x_i = remainingBudget, l_i <= x_i <= u_i.
 * By strict concavity (0 < ALPHA < 1), KKT optimality yields:
 *   x_i*(μ) = clamp( (ALPHA * W_i * A_i / μ)^(1 / (1 - ALPHA)), l_i, u_i )
 * Since Σ x_i*(μ) is strictly decreasing in μ > 0, binary search finds the unique global optimum to 1e-6 precision.
 */
function solveConcaveAllocation(
  coeffs: DistrictOptimizationCoeff[],
  totalBudgetCr: number,
  strategy: AllocationStrategy,
  equityWeight: number,
  minSharePct: number,
  maxSharePct: number,
  lockedAllocations: Record<string, number>
): number[] {
  const n = coeffs.length;
  const allocations = new Array<number>(n).fill(0);
  const lockedMask = new Array<boolean>(n).fill(false);

  let lockedTotal = 0;
  for (let i = 0; i < n; i++) {
    const id = coeffs[i].item.district.id;
    const lockedVal = lockedAllocations[id];
    if (typeof lockedVal === 'number' && Number.isFinite(lockedVal) && lockedVal >= 0) {
      lockedMask[i] = true;
      allocations[i] = lockedVal;
      lockedTotal += lockedVal;
    }
  }

  // If locked allocations exceed total budget, scale them proportionally so total budget invariant holds
  if (lockedTotal > totalBudgetCr && lockedTotal > 0) {
    const scale = totalBudgetCr / lockedTotal;
    for (let i = 0; i < n; i++) {
      if (lockedMask[i]) allocations[i] *= scale;
    }
    return allocations;
  }

  const freeIndices: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!lockedMask[i]) freeIndices.push(i);
  }

  const remainingBudget = Math.max(0, totalBudgetCr - lockedTotal);
  if (freeIndices.length === 0 || remainingBudget <= 1e-6) {
    return allocations;
  }

  const rawMin = (totalBudgetCr * Math.max(0, minSharePct)) / 100;
  const rawMax = (totalBudgetCr * Math.min(100, maxSharePct)) / 100;

  // Ensure feasibility of box bounds against remainingBudget
  const feasibleMin = Math.min(rawMin, remainingBudget / freeIndices.length);
  const feasibleMax = Math.max(rawMax, remainingBudget / freeIndices.length + 1e-4);

  const weights = freeIndices.map((idx) => {
    const c = coeffs[idx];
    const eqTerm = Math.pow(c.equityFactor, 1.35 * equityWeight);
    const effTerm = Math.pow(1.0, 1 - equityWeight);
    const corridorTerm = strategy === 'corridor_catalyst' ? c.corridorBoost : 1.0;
    return ALPHA * c.prodA * eqTerm * effTerm * corridorTerm;
  });

  const exponent = 1 / (1 - ALPHA);

  const sumAtMu = (mu: number) => {
    let sum = 0;
    for (let k = 0; k < freeIndices.length; k++) {
      const unconstrained = Math.pow(weights[k] / mu, exponent);
      sum += Math.max(feasibleMin, Math.min(feasibleMax, unconstrained));
    }
    return sum;
  };

  // Bracket μ cleanly
  let muLow = 1e-9;
  let muHigh = 1e9;
  while (sumAtMu(muLow) < remainingBudget && muLow > 1e-18) muLow *= 0.1;
  while (sumAtMu(muHigh) > remainingBudget && muHigh < 1e18) muHigh *= 10;

  for (let iter = 0; iter < 80; iter++) {
    const muMid = Math.sqrt(muLow * muHigh); // geometric bisection for wide dynamic range
    if (sumAtMu(muMid) > remainingBudget) {
      muLow = muMid;
    } else {
      muHigh = muMid;
    }
  }

  const muOpt = Math.sqrt(muLow * muHigh);
  let assignedFree = 0;
  for (let k = 0; k < freeIndices.length; k++) {
    const idx = freeIndices[k];
    const unconstrained = Math.pow(weights[k] / muOpt, exponent);
    const val = Math.max(feasibleMin, Math.min(feasibleMax, unconstrained));
    allocations[idx] = val;
    assignedFree += val;
  }

  // Final tiny rounding reconciliation so total equals totalBudgetCr exactly
  const residual = remainingBudget - assignedFree;
  if (Math.abs(residual) > 1e-4 && freeIndices.length > 0) {
    allocations[freeIndices[0]] = Math.max(0, allocations[freeIndices[0]] + residual);
  }

  return allocations;
}

function evaluatePortfolio(
  coeffs: DistrictOptimizationCoeff[],
  allocations: number[],
  totalBudgetCr: number,
  lockedAllocations: Record<string, number>,
  baselineGini: number
): {
  rows: DistrictAllocationResult[];
  totalIncrementalGddpCr: number;
  postGini: number;
  giniReductionBps: number;
  avgBcr: number;
  totalJobs: number;
  topToBottomAfter: number;
} {
  let totalDeltaGddp = 0;
  let totalJobs = 0;

  const postEntries: Array<{ pciRs: number; populationLakhs: number }> = [];
  const rows: DistrictAllocationResult[] = coeffs.map((c, idx) => {
    const d = c.item.district;
    const allocatedCr = Number(Math.max(0, allocations[idx]).toFixed(1));
    const deltaGddpCr = allocatedCr > 0 ? c.prodA * Math.pow(allocatedCr, ALPHA) : 0;
    const bcr = allocatedCr > 0 ? deltaGddpCr / allocatedCr : 0;
    const marginalReturn =
      allocatedCr > 0 ? ALPHA * c.prodA * Math.pow(allocatedCr, ALPHA - 1) : 0;

    // 5-year steady-state annual GDDP increment (~34% of 5-yr cumulative output) converted to PCI uplift
    const annualGddpUpliftCr = deltaGddpCr * 0.34;
    // 1 Crore = 100 Lakhs -> Rs Cr / Pop Lakhs * 100 = Rs per capita
    const pciUpliftRs = Math.round((annualGddpUpliftCr / Math.max(0.5, d.populationLakhs)) * 100);
    const postPciRs = d.perCapitaIncomeRs + pciUpliftRs;
    const jobs = Math.round(allocatedCr * c.jobsPerCrore);

    totalDeltaGddp += deltaGddpCr;
    totalJobs += jobs;
    postEntries.push({ pciRs: postPciRs, populationLakhs: d.populationLakhs });

    const isLocked =
      typeof lockedAllocations[d.id] === 'number' && Number.isFinite(lockedAllocations[d.id]);

    return {
      districtId: d.id,
      districtName: d.name,
      region: d.region,
      corridorTag: d.corridorTag,
      devClass: c.item.devClass,
      deiScore: c.item.deiScore,
      baselineGddpCr: d.gddpCurrentCr,
      baselinePciRs: d.perCapitaIncomeRs,
      allocatedCr,
      budgetSharePct: totalBudgetCr > 0 ? Number(((allocatedCr / totalBudgetCr) * 100).toFixed(2)) : 0,
      locked: isLocked,
      projected5YrDeltaGddpCr: Number(deltaGddpCr.toFixed(1)),
      benefitCostRatio: Number(bcr.toFixed(2)),
      projectedPciUpliftRs: pciUpliftRs,
      projectedPciUpliftPct: Number(((pciUpliftRs / Math.max(1, d.perCapitaIncomeRs)) * 100).toFixed(2)),
      estimatedJobs: jobs,
      marginalReturn: Number(marginalReturn.toFixed(2)),
    };
  });

  const postGini = computePopulationWeightedGini(postEntries);
  const giniReductionBps = Math.round((baselineGini - postGini) * 10_000);
  const pcisAfter = postEntries.map((p) => p.pciRs);
  const topToBottomAfter =
    pcisAfter.length > 0
      ? Number((Math.max(...pcisAfter) / Math.max(1, Math.min(...pcisAfter))).toFixed(2))
      : 1;

  return {
    rows,
    totalIncrementalGddpCr: Number(totalDeltaGddp.toFixed(1)),
    postGini,
    giniReductionBps,
    avgBcr: totalBudgetCr > 0 ? Number((totalDeltaGddp / totalBudgetCr).toFixed(2)) : 0,
    totalJobs,
    topToBottomAfter,
  };
}

export function optimizeStateCapitalAllocation(
  analytics: ComputedDistrictAnalytics[],
  input: BudgetOptimizationInput
): BudgetOptimizationResult {
  const totalBudgetCr = Math.max(500, Math.min(250_000, input.totalBudgetCr));
  const minSharePct = Math.max(0, Math.min(3.5, input.minDistrictSharePct ?? 1.2));
  const maxSharePct = Math.max(4.5, Math.min(35, input.maxDistrictSharePct ?? 14));
  const locked = input.lockedAllocations ?? {};
  const effectiveEquityWeight = getEffectiveEquityWeight(input.strategy, input.equityWeight);

  const coeffs = buildDistrictCoefficients(analytics);
  const baselineEntries = analytics.map((a) => ({
    pciRs: a.district.perCapitaIncomeRs,
    populationLakhs: a.district.populationLakhs,
  }));
  const baselineGini = computePopulationWeightedGini(baselineEntries);
  const basePcis = analytics.map((a) => a.district.perCapitaIncomeRs);
  const topToBottomBefore =
    basePcis.length > 0
      ? Number((Math.max(...basePcis) / Math.max(1, Math.min(...basePcis))).toFixed(2))
      : 1;

  // Solve active portfolio
  const activeAllocations = solveConcaveAllocation(
    coeffs,
    totalBudgetCr,
    input.strategy,
    effectiveEquityWeight,
    minSharePct,
    maxSharePct,
    locked
  );
  const evaluated = evaluatePortfolio(coeffs, activeAllocations, totalBudgetCr, locked, baselineGini);

  // Build 21-point exact Pareto Frontier (λ = 0.00 .. 1.00)
  const paretoFrontier: ParetoFrontierPoint[] = [];
  for (let step = 0; step <= 20; step++) {
    const lam = Number((step * 0.05).toFixed(2));
    const frontierAlloc = solveConcaveAllocation(
      coeffs,
      totalBudgetCr,
      'balanced_pareto',
      lam,
      minSharePct,
      maxSharePct,
      locked
    );
    const frontierEval = evaluatePortfolio(coeffs, frontierAlloc, totalBudgetCr, locked, baselineGini);
    paretoFrontier.push({
      equityWeight: lam,
      equityWeightPct: Math.round(lam * 100),
      incrementalGddpCr: frontierEval.totalIncrementalGddpCr,
      postGini: frontierEval.postGini,
      giniReductionBps: frontierEval.giniReductionBps,
      avgBcr: frontierEval.avgBcr,
      estimatedJobs: frontierEval.totalJobs,
    });
  }

  // Regional summary
  const totalBaseGddp = analytics.reduce((s, a) => s + a.district.gddpCurrentCr, 0);
  const regions: RegionName[] = ['North Andhra', 'Coastal Andhra', 'Rayalaseema'];
  const regionalSummary: RegionalAllocationSummary[] = regions.map((region) => {
    const rRows = evaluated.rows.filter((r) => r.region === region);
    const regBaseGddp = rRows.reduce((s, r) => s + r.baselineGddpCr, 0);
    const regAlloc = rRows.reduce((s, r) => s + r.allocatedCr, 0);
    const regDelta = rRows.reduce((s, r) => s + r.projected5YrDeltaGddpCr, 0);
    const regJobs = rRows.reduce((s, r) => s + r.estimatedJobs, 0);
    return {
      region,
      districtCount: rRows.length,
      baselineGddpSharePct: Number(((regBaseGddp / Math.max(1, totalBaseGddp)) * 100).toFixed(1)),
      allocatedCr: Number(regAlloc.toFixed(1)),
      budgetSharePct: Number(((regAlloc / Math.max(1, totalBudgetCr)) * 100).toFixed(1)),
      projected5YrDeltaGddpCr: Number(regDelta.toFixed(1)),
      avgBcr: regAlloc > 0 ? Number((regDelta / regAlloc).toFixed(2)) : 0,
      estimatedJobs: regJobs,
    };
  });

  const sortedRows = [...evaluated.rows].sort((a, b) => b.allocatedCr - a.allocatedCr);

  return {
    totalBudgetCr,
    strategy: input.strategy,
    effectiveEquityWeight,
    totalIncrementalGddpCr: evaluated.totalIncrementalGddpCr,
    portfolioBcr: evaluated.avgBcr,
    totalEstimatedJobs: evaluated.totalJobs,
    baselinePciGini: baselineGini,
    postAllocationPciGini: evaluated.postGini,
    giniReductionBps: evaluated.giniReductionBps,
    topToBottomPciRatioBefore: topToBottomBefore,
    topToBottomPciRatioAfter: evaluated.topToBottomAfter,
    allocations: sortedRows,
    regionalSummary,
    paretoFrontier,
  };
}

function escapeCsvCell(raw: string | number): string {
  const str = String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildAllocationPlanCsv(result: BudgetOptimizationResult): string {
  const header = [
    'DistrictId',
    'DistrictName',
    'Region',
    'DevelopmentTier',
    'DEI_Score',
    'AllocatedBudget_Cr',
    'BudgetShare_Pct',
    'Locked',
    'Projected5YrDeltaGDDP_Cr',
    'BenefitCostRatio',
    'ProjectedPciUplift_Rs',
    'ProjectedPciUplift_Pct',
    'EstimatedJobs',
    'Strategy',
  ];

  const rows = result.allocations.map((r) =>
    [
      r.districtId,
      r.districtName,
      r.region,
      r.devClass,
      r.deiScore,
      r.allocatedCr,
      r.budgetSharePct,
      r.locked ? 'Yes' : 'No',
      r.projected5YrDeltaGddpCr,
      r.benefitCostRatio,
      r.projectedPciUpliftRs,
      r.projectedPciUpliftPct,
      r.estimatedJobs,
      result.strategy,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header.join(','), ...rows].join('\n');
}
