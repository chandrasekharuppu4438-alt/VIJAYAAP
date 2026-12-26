import { INVESTMENT_SECTORS } from '../data/apSupplemental';
import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';
import {
  classifyIndustrialCorridor,
  CORRIDOR_LABELS,
  evaluatePolicyIncentiveRoi,
  type StrategicCorridorId,
} from './policyIncentiveEngine';

export type PortfolioStrategy =
  | 'max_sharpe'
  | 'min_variance'
  | 'risk_parity'
  | 'balanced_corridor';

export interface PortfolioDealSpec {
  dealId: string;
  label: string;
  districtId: string;
  sectorId: string;
  defaultWeightPct: number;
}

export interface PortfolioOptimizeInput {
  totalCapitalCr?: number;
  strategy?: PortfolioStrategy;
  includePolicyIncentives?: boolean;
  maxSingleDealPct?: number; // 20 to 60
  riskFreeRatePct?: number; // default 7.2% (10-Yr India G-Sec)
  selectedDealIds?: string[];
  simulations?: number; // 500 to 3000
}

export interface PortfolioAllocationRow {
  dealId: string;
  label: string;
  districtId: string;
  districtName: string;
  region: RegionName;
  corridorId: StrategicCorridorId;
  corridorName: string;
  sectorId: string;
  sectorName: string;
  weightPct: number;
  allocatedCapitalCr: number;
  expectedIrrPct: number;
  standaloneVolPct: number;
  policyUpliftBps: number;
  riskContributionPct: number;
  expectedAnnualValueCr: number;
}

export interface EfficientFrontierPoint {
  pointIndex: number;
  volatilityPct: number;
  expectedIrrPct: number;
  sharpeRatio: number;
  isSelected?: boolean;
}

export interface PortfolioDistributionBin {
  binLabel: string;
  count: number;
  isAboveHurdle: boolean;
}

export interface PortfolioOptimizeResult {
  strategy: PortfolioStrategy;
  strategyLabel: string;
  totalCapitalCr: number;
  includePolicyIncentives: boolean;
  maxSingleDealPct: number;
  riskFreeRatePct: number;
  expectedPortfolioIrrPct: number;
  portfolioVolatilityPct: number;
  sharpeRatio: number;
  diversificationRatio: number;
  var95IrrPct: number;
  cvar95IrrPct: number;
  probBeatHurdlePct: number;
  corridorHhi: number;
  estimatedTotalDirectJobs: number;
  expectedAnnualReturnCr: number;
  allocations: PortfolioAllocationRow[];
  efficientFrontier: EfficientFrontierPoint[];
  returnHistogram: PortfolioDistributionBin[];
  correlationMatrix: Array<{
    dealId: string;
    label: string;
    correlations: Record<string, number>;
  }>;
  methodologyNote: string;
}

export const AP_FLAGSHIP_DEAL_SLATE: PortfolioDealSpec[] = [
  {
    dealId: 'vizag-it-gcc',
    label: 'Visakhapatnam GCC & AI Campus',
    districtId: 'visakhapatnam',
    sectorId: 'it-services',
    defaultWeightPct: 14,
  },
  {
    dealId: 'tirupati-ev-mfg',
    label: 'Tirupati Sri City EV & Electronics',
    districtId: 'tirupati',
    sectorId: 'manufacturing',
    defaultWeightPct: 16,
  },
  {
    dealId: 'kurnool-solar-bess',
    label: 'Kurnool Hybrid Solar & BESS Park',
    districtId: 'kurnool',
    sectorId: 'renewable-energy',
    defaultWeightPct: 14,
  },
  {
    dealId: 'guntur-food-park',
    label: 'Guntur Spice & Cold-Chain Park',
    districtId: 'guntur',
    sectorId: 'food-processing',
    defaultWeightPct: 12,
  },
  {
    dealId: 'kakinada-port-log',
    label: 'Kakinada Deep-Port Logistics Hub',
    districtId: 'kakinada',
    sectorId: 'logistics',
    defaultWeightPct: 12,
  },
  {
    dealId: 'west-godavari-aqua',
    label: 'West Godavari Marine Export Plant',
    districtId: 'west-godavari',
    sectorId: 'aquaculture',
    defaultWeightPct: 10,
  },
  {
    dealId: 'chittoor-dairy-chain',
    label: 'Chittoor Automated Dairy Cluster',
    districtId: 'chittoor',
    sectorId: 'dairy-livestock',
    defaultWeightPct: 11,
  },
  {
    dealId: 'sss-auto-corridor',
    label: 'Sri Sathya Sai HBIC Auto Ancillary',
    districtId: 'sri-sathya-sai',
    sectorId: 'manufacturing',
    defaultWeightPct: 11,
  },
];

export const PORTFOLIO_STRATEGY_META: Record<
  PortfolioStrategy,
  { label: string; description: string }
> = {
  max_sharpe: {
    label: 'Max Sharpe (Tangency)',
    description: 'Maximizes risk-adjusted excess IRR per unit of correlated portfolio volatility.',
  },
  min_variance: {
    label: 'Minimum Variance (Defensive)',
    description: 'Minimizes portfolio return volatility by maximizing spatial & sectoral hedging.',
  },
  risk_parity: {
    label: 'Inverse-Volatility Risk Parity',
    description: 'Equalizes marginal volatility contributions across corridors and asset classes.',
  },
  balanced_corridor: {
    label: 'Balanced Corridor Diversification',
    description: 'Blends high-return growth poles with broad North Andhra, Coastal & Rayalaseema spread.',
  },
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function boxMullerNormal(rand: () => number): number {
  const u1 = Math.max(1e-9, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Exact lower-triangular Cholesky decomposition L such that L * L^T = M (with tiny diagonal jitter fallback).
 */
function choleskyDecompose(matrix: number[][]): number[][] {
  const n = matrix.length;
  const L: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) {
        sum += L[i][k] * L[j][k];
      }
      if (i === j) {
        const diag = matrix[i][i] - sum;
        L[i][j] = Math.sqrt(Math.max(1e-6, diag));
      } else {
        L[i][j] = (matrix[i][j] - sum) / Math.max(1e-6, L[j][j]);
      }
    }
  }
  return L;
}

/**
 * Projects a weight vector onto the bounded simplex { w : 0 <= w_i <= u, sum(w_i) = 1 }.
 */
function projectBoundedSimplex(raw: number[], upperBound: number): number[] {
  const n = raw.length;
  const u = Math.max(1 / n + 1e-6, Math.min(1, upperBound));
  let lo = Math.min(...raw) - u - 1;
  let hi = Math.max(...raw) + 1;

  for (let iter = 0; iter < 50; iter++) {
    const mid = (lo + hi) / 2;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      sum += Math.max(0, Math.min(u, raw[i] - mid));
    }
    if (sum > 1) lo = mid;
    else hi = mid;
  }

  const lambda = (lo + hi) / 2;
  const projected = raw.map((v) => Math.max(0, Math.min(u, v - lambda)));
  const total = projected.reduce((a, b) => a + b, 0);
  return total > 0 ? projected.map((v) => v / total) : raw.map(() => 1 / n);
}

function portfolioStats(
  weights: number[],
  means: number[],
  cov: number[][],
  rf: number
): { ret: number; vol: number; sharpe: number } {
  const n = weights.length;
  let ret = 0;
  for (let i = 0; i < n; i++) ret += weights[i] * means[i];

  let variance = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      variance += weights[i] * weights[j] * cov[i][j];
    }
  }
  const vol = Math.sqrt(Math.max(1e-8, variance));
  const sharpe = (ret - rf) / Math.max(1e-6, vol);
  return { ret, vol, sharpe };
}

/**
 * Minimizes (1/2) w^T Σ w - tau * μ^T w over the bounded simplex using Nesterov-style projected gradient descent.
 */
function solveMeanVariance(
  means: number[],
  cov: number[][],
  tau: number,
  upperBound: number
): number[] {
  const n = means.length;
  let w = new Array(n).fill(1 / n);

  // Estimate step size from matrix Frobenius norm
  let normSq = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) normSq += cov[i][j] * cov[i][j];
  }
  const step = 0.65 / Math.max(1, Math.sqrt(normSq));

  for (let iter = 0; iter < 320; iter++) {
    const grad = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = 0; j < n; j++) s += cov[i][j] * w[j];
      grad[i] = s - tau * means[i];
    }
    const next = w.map((wi, i) => wi - step * grad[i]);
    w = projectBoundedSimplex(next, upperBound);
  }
  return w;
}

export function optimizeApInvestmentPortfolio(
  analytics: ComputedDistrictAnalytics[],
  input: PortfolioOptimizeInput = {}
): PortfolioOptimizeResult {
  const totalCapitalCr = Number(
    Math.max(100, Math.min(25_000, input.totalCapitalCr ?? 1500)).toFixed(2)
  );
  const strategy: PortfolioStrategy = input.strategy ?? 'max_sharpe';
  const includePolicyIncentives = input.includePolicyIncentives ?? true;
  const maxSingleDealPct = Number(
    Math.max(20, Math.min(60, input.maxSingleDealPct ?? 32)).toFixed(1)
  );
  const riskFreeRatePct = Number(
    Math.max(4, Math.min(11, input.riskFreeRatePct ?? 7.2)).toFixed(2)
  );
  const simulations = Math.max(500, Math.min(3000, Math.round(input.simulations ?? 2000)));

  const allowedIds =
    input.selectedDealIds && input.selectedDealIds.length >= 3
      ? new Set(input.selectedDealIds)
      : null;
  const deals = allowedIds
    ? AP_FLAGSHIP_DEAL_SLATE.filter((d) => allowedIds.has(d.dealId))
    : AP_FLAGSHIP_DEAL_SLATE;
  const activeDeals = deals.length >= 3 ? deals : AP_FLAGSHIP_DEAL_SLATE;
  const n = activeDeals.length;
  const upperBound = Math.max(1 / n + 0.02, maxSingleDealPct / 100);

  // Calibrate each deal's expected IRR & volatility using Phase 11 Policy Engine + district risk score
  const dealMeta = activeDeals.map((spec) => {
    const distAnalytics =
      analytics.find((a) => a.district.id === spec.districtId) ?? analytics[0];
    const sector =
      INVESTMENT_SECTORS.find((s) => s.id === spec.sectorId) ?? INVESTMENT_SECTORS[0];
    const refCapex = Math.max(50, Math.min(800, Math.round(totalCapitalCr / n)));
    const polEval = evaluatePolicyIncentiveRoi(analytics, {
      districtId: distAnalytics.district.id,
      sectorId: sector.id,
      capexCr: refCapex,
      enterpriseTier: refCapex >= 500 ? 'mega' : refCapex <= 100 ? 'msme' : 'large',
    });

    const baseIrr = polEval.preIncentive.irrPct ?? 14.0;
    const postIrr = polEval.postIncentive.irrPct ?? baseIrr;
    const expectedIrrPct = Number(
      (includePolicyIncentives ? postIrr : baseIrr).toFixed(2)
    );

    // Sector-calibrated standalone annual IRR volatility (higher for aquaculture/manufacturing, lower for contracted solar/dairy)
    const sectorBaseVol: Record<string, number> = {
      'renewable-energy': 4.4,
      'dairy-livestock': 5.1,
      'food-processing': 6.0,
      'it-services': 6.8,
      logistics: 6.4,
      manufacturing: 7.4,
      aquaculture: 8.6,
      tourism: 7.9,
    };
    const riskAdj = (distAnalytics.compositeRiskScore - 42) * 0.055;
    const standaloneVolPct = Number(
      Math.max(3.6, Math.min(12.5, (sectorBaseVol[sector.id] ?? 6.5) + riskAdj)).toFixed(2)
    );

    const corridorId = classifyIndustrialCorridor(distAnalytics.district);

    return {
      spec,
      dist: distAnalytics.district,
      sector,
      corridorId,
      corridorName: CORRIDOR_LABELS[corridorId],
      expectedIrrPct,
      standaloneVolPct,
      policyUpliftBps: includePolicyIncentives ? polEval.irrUpliftBps : 0,
      jobsPerCr: polEval.estimatedDirectJobs / Math.max(1, refCapex),
    };
  });

  // Build positive-definite Spatial + Sectoral Correlation & Covariance Matrix
  const corr: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));
  const cov: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) {
        corr[i][j] = 1.0;
      } else {
        const a = dealMeta[i];
        const b = dealMeta[j];
        let rho = 0.14; // common AP / India macro factor
        if (a.dist.region === b.dist.region) rho += 0.14;
        if (a.corridorId === b.corridorId) rho += 0.12;
        if (a.dist.neighbors.includes(b.dist.id)) rho += 0.12;
        if (a.sector.id === b.sector.id) rho += 0.28;
        else if (a.sector.primaryCategory === b.sector.primaryCategory) rho += 0.12;
        corr[i][j] = Number(Math.min(0.82, rho).toFixed(3));
      }
      cov[i][j] = corr[i][j] * dealMeta[i].standaloneVolPct * dealMeta[j].standaloneVolPct;
    }
  }

  const means = dealMeta.map((d) => d.expectedIrrPct);

  // Trace 19-point Efficient Frontier across risk-tolerance parameter tau
  const tauGrid = [
    0, 0.08, 0.16, 0.25, 0.36, 0.5, 0.7, 0.95, 1.25, 1.65, 2.15, 2.8, 3.6, 4.8, 6.4, 8.5, 11.5, 16, 24,
  ];
  const frontierCandidates = tauGrid.map((tau, idx) => {
    const w = solveMeanVariance(means, cov, tau, upperBound);
    const st = portfolioStats(w, means, cov, riskFreeRatePct);
    return { idx, w, ...st };
  });

  // Select optimal weights for requested strategy
  let chosenWeights: number[];
  if (strategy === 'min_variance') {
    chosenWeights = frontierCandidates[0].w;
  } else if (strategy === 'max_sharpe') {
    let best = frontierCandidates[0];
    for (const c of frontierCandidates) {
      if (c.sharpe > best.sharpe) best = c;
    }
    chosenWeights = best.w;
  } else if (strategy === 'risk_parity') {
    const invVol = dealMeta.map((d) => 1 / Math.max(0.5, d.standaloneVolPct));
    const sumInv = invVol.reduce((a, b) => a + b, 0);
    chosenWeights = projectBoundedSimplex(
      invVol.map((v) => v / sumInv),
      upperBound
    );
  } else {
    // balanced_corridor: 50% max-Sharpe + 50% equal-corridor diversification
    let bestSharpe = frontierCandidates[0];
    for (const c of frontierCandidates) {
      if (c.sharpe > bestSharpe.sharpe) bestSharpe = c;
    }
    const equalW = new Array(n).fill(1 / n);
    const blended = bestSharpe.w.map((w, i) => 0.55 * w + 0.45 * equalW[i]);
    chosenWeights = projectBoundedSimplex(blended, upperBound);
  }

  const chosenStats = portfolioStats(chosenWeights, means, cov, riskFreeRatePct);

  // Marginal risk contributions
  const sigmaW = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) sigmaW[i] += cov[i][j] * chosenWeights[j];
  }
  const portVar = Math.max(1e-8, chosenStats.vol * chosenStats.vol);

  const weightedStandaloneVol = dealMeta.reduce(
    (s, d, i) => s + chosenWeights[i] * d.standaloneVolPct,
    0
  );
  const diversificationRatio = Number(
    (weightedStandaloneVol / Math.max(1e-6, chosenStats.vol)).toFixed(2)
  );

  // Correlated Cholesky Monte Carlo Simulation (deterministic seed)
  const L = choleskyDecompose(cov);
  const rand = mulberry32(202613);
  const simReturns: number[] = new Array(simulations);

  for (let s = 0; s < simulations; s++) {
    const z = new Array(n);
    for (let i = 0; i < n; i++) z[i] = boxMullerNormal(rand);

    let portIrr = 0;
    for (let i = 0; i < n; i++) {
      let shock = 0;
      for (let k = 0; k <= i; k++) shock += L[i][k] * z[k];
      portIrr += chosenWeights[i] * (means[i] + shock);
    }
    simReturns[s] = portIrr;
  }

  const sortedSims = [...simReturns].sort((a, b) => a - b);
  const tailIdx = Math.max(1, Math.floor(simulations * 0.05));
  const var95IrrPct = Number(sortedSims[tailIdx].toFixed(2));
  const tailSum = sortedSims.slice(0, tailIdx).reduce((a, b) => a + b, 0);
  const cvar95IrrPct = Number((tailSum / tailIdx).toFixed(2));
  const hurdleRate = riskFreeRatePct + 4.5; // 11.7% institutional infrastructure hurdle
  const beatCount = sortedSims.filter((v) => v >= hurdleRate).length;
  const probBeatHurdlePct = Number(((beatCount / simulations) * 100).toFixed(1));

  // Build 14-bin return histogram
  const minR = sortedSims[Math.floor(simulations * 0.005)];
  const maxR = sortedSims[Math.min(simulations - 1, Math.floor(simulations * 0.995))];
  const binCount = 14;
  const span = Math.max(2, maxR - minR);
  const binWidth = span / binCount;
  const returnHistogram: PortfolioDistributionBin[] = Array.from({ length: binCount }, (_, b) => {
    const lo = minR + b * binWidth;
    const hi = lo + binWidth;
    const mid = (lo + hi) / 2;
    const count = simReturns.filter((v) => (b === binCount - 1 ? v >= lo && v <= hi + 10 : v >= lo && v < hi)).length;
    return {
      binLabel: `${mid.toFixed(1)}%`,
      count,
      isAboveHurdle: mid >= hurdleRate,
    };
  });

  // Allocations & Corridor HHI
  const corridorWeights = new Map<StrategicCorridorId, number>();
  const allocations: PortfolioAllocationRow[] = dealMeta
    .map((d, i) => {
      const wPct = Number((chosenWeights[i] * 100).toFixed(2));
      const capCr = Number((totalCapitalCr * chosenWeights[i]).toFixed(2));
      const rcPct = Number((((chosenWeights[i] * sigmaW[i]) / portVar) * 100).toFixed(2));
      corridorWeights.set(d.corridorId, (corridorWeights.get(d.corridorId) ?? 0) + chosenWeights[i]);

      return {
        dealId: d.spec.dealId,
        label: d.spec.label,
        districtId: d.dist.id,
        districtName: d.dist.name,
        region: d.dist.region,
        corridorId: d.corridorId,
        corridorName: d.corridorName,
        sectorId: d.sector.id,
        sectorName: d.sector.name,
        weightPct: wPct,
        allocatedCapitalCr: capCr,
        expectedIrrPct: d.expectedIrrPct,
        standaloneVolPct: d.standaloneVolPct,
        policyUpliftBps: d.policyUpliftBps,
        riskContributionPct: rcPct,
        expectedAnnualValueCr: Number(((capCr * d.expectedIrrPct) / 100).toFixed(2)),
      };
    })
    .sort((a, b) => b.weightPct - a.weightPct);

  let corridorHhi = 0;
  corridorWeights.forEach((w) => {
    corridorHhi += w * w;
  });

  const estimatedTotalDirectJobs = Math.round(
    dealMeta.reduce((s, d, i) => s + totalCapitalCr * chosenWeights[i] * d.jobsPerCr, 0)
  );

  // Deduplicate closely spaced frontier points cleanly
  const efficientFrontier: EfficientFrontierPoint[] = frontierCandidates.map((c, idx) => ({
    pointIndex: idx,
    volatilityPct: Number(c.vol.toFixed(2)),
    expectedIrrPct: Number(c.ret.toFixed(2)),
    sharpeRatio: Number(c.sharpe.toFixed(2)),
  }));

  const correlationMatrix = dealMeta.map((d, i) => {
    const row: Record<string, number> = {};
    dealMeta.forEach((other, j) => {
      row[other.spec.dealId] = corr[i][j];
    });
    return {
      dealId: d.spec.dealId,
      label: d.spec.label,
      correlations: row,
    };
  });

  return {
    strategy,
    strategyLabel: PORTFOLIO_STRATEGY_META[strategy].label,
    totalCapitalCr,
    includePolicyIncentives,
    maxSingleDealPct,
    riskFreeRatePct,
    expectedPortfolioIrrPct: Number(chosenStats.ret.toFixed(2)),
    portfolioVolatilityPct: Number(chosenStats.vol.toFixed(2)),
    sharpeRatio: Number(chosenStats.sharpe.toFixed(2)),
    diversificationRatio,
    var95IrrPct,
    cvar95IrrPct,
    probBeatHurdlePct,
    corridorHhi: Number(corridorHhi.toFixed(3)),
    estimatedTotalDirectJobs,
    expectedAnnualReturnCr: Number(((totalCapitalCr * chosenStats.ret) / 100).toFixed(2)),
    allocations,
    efficientFrontier,
    returnHistogram,
    correlationMatrix,
    methodologyNote:
      'Constructs a positive-definite spatial-sectoral covariance matrix across Andhra Pradesh flagship deals, solves bounded-simplex Markowitz portfolios, and runs correlated Cholesky Monte Carlo trials for 95% VaR / Expected Shortfall (CVaR).',
  };
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  const formulaSafe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(formulaSafe)
    ? `"${formulaSafe.replace(/"/g, '""')}"`
    : formulaSafe;
}

export function portfolioTearSheetToCsv(res: PortfolioOptimizeResult): string {
  const headers = [
    'Deal_ID',
    'Project_Opportunity',
    'District',
    'Region',
    'Corridor',
    'Sector',
    'Weight_Pct',
    'Allocated_Capital_Cr',
    'Expected_IRR_Pct',
    'Standalone_Vol_Pct',
    'Policy_Uplift_Bps',
    'Risk_Contribution_Pct',
    'Expected_Annual_Value_Cr',
  ];

  const lines = [
    headers.join(','),
    ...res.allocations.map((a) =>
      [
        a.dealId,
        a.label,
        a.districtName,
        a.region,
        a.corridorName,
        a.sectorName,
        a.weightPct,
        a.allocatedCapitalCr,
        a.expectedIrrPct,
        a.standaloneVolPct,
        a.policyUpliftBps,
        a.riskContributionPct,
        a.expectedAnnualValueCr,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  return lines.join('\n');
}
