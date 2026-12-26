import type {
  CashFlowRow,
  ComputedDistrictAnalytics,
  DeiWeights,
  DevelopmentClass,
  DistrictRecord,
  FinancialProjectInput,
  FinancialResult,
  InvestmentSector,
  MonteCarloConfig,
  MonteCarloResult,
} from '../types/economic';

export const DEFAULT_DEI_WEIGHTS: DeiWeights = {
  economic: 0.25,
  agriculture: 0.2,
  industrial: 0.2,
  humanDev: 0.15,
  infrastructure: 0.1,
  marketAccess: 0.1,
};

export const EQUAL_DEI_WEIGHTS: DeiWeights = {
  economic: 1 / 6,
  agriculture: 1 / 6,
  industrial: 1 / 6,
  humanDev: 1 / 6,
  infrastructure: 1 / 6,
  marketAccess: 1 / 6,
};

export const INDUSTRIAL_FOCUS_WEIGHTS: DeiWeights = {
  economic: 0.22,
  agriculture: 0.1,
  industrial: 0.3,
  humanDev: 0.13,
  infrastructure: 0.15,
  marketAccess: 0.1,
};

function minMaxNorm(value: number, min: number, max: number): number {
  if (max === min) return 50;
  return ((value - min) / (max - min)) * 100;
}

export function computeAllDistrictAnalytics(
  districts: DistrictRecord[],
  weights: DeiWeights = DEFAULT_DEI_WEIGHTS
): ComputedDistrictAnalytics[] {
  const sumW =
    weights.economic +
    weights.agriculture +
    weights.industrial +
    weights.humanDev +
    weights.infrastructure +
    weights.marketAccess;

  const normW = {
    economic: weights.economic / (sumW || 1),
    agriculture: weights.agriculture / (sumW || 1),
    industrial: weights.industrial / (sumW || 1),
    humanDev: weights.humanDev / (sumW || 1),
    infrastructure: weights.infrastructure / (sumW || 1),
    marketAccess: weights.marketAccess / (sumW || 1),
  };

  const gddps = districts.map((d) => d.gddpCurrentCr);
  const pcis = districts.map((d) => d.perCapitaIncomeRs);
  const growths = districts.map((d) => d.realGrowthPct);
  const minGddp = Math.min(...gddps);
  const maxGddp = Math.max(...gddps);
  const minPci = Math.min(...pcis);
  const maxPci = Math.max(...pcis);
  const minGrowth = Math.min(...growths);
  const maxGrowth = Math.max(...growths);

  const meanGrowth = growths.reduce((a, b) => a + b, 0) / growths.length;
  const stdGrowth = Math.sqrt(
    growths.reduce((acc, v) => acc + Math.pow(v - meanGrowth, 2), 0) / growths.length
  );

  const rawItems = districts.map((d) => {
    const economic =
      0.4 * minMaxNorm(d.gddpCurrentCr, minGddp, maxGddp) +
      0.4 * minMaxNorm(d.perCapitaIncomeRs, minPci, maxPci) +
      0.2 * minMaxNorm(d.realGrowthPct, minGrowth, maxGrowth);

    const agriculture =
      0.45 * d.cropProductivityScore +
      0.35 * d.irrigationCoveragePct +
      0.2 * d.livestockDensityIndex;

    const industrial =
      0.55 * d.manufacturingIndex + 0.45 * d.msmeDensityScore;

    const humanDev =
      0.5 * d.literacyPct + 0.5 * d.healthcareEducationIndex;

    const infrastructure =
      0.5 * d.roadDensityIndex + 0.5 * d.powerWaterReadiness;

    const marketAccess =
      0.65 * d.portRailAccessScore + 0.35 * d.urbanisationPct;

    const deiScore =
      normW.economic * economic +
      normW.agriculture * agriculture +
      normW.industrial * industrial +
      normW.humanDev * humanDev +
      normW.infrastructure * infrastructure +
      normW.marketAccess * marketAccess;

    // Sectoral HHI & Diversification (Chapter 17.7)
    const s1 = d.agricultureSharePct / 100;
    const s2 = d.industrySharePct / 100;
    const s3 = d.servicesSharePct / 100;
    const hhi = s1 * s1 + s2 * s2 + s3 * s3;
    const diversificationScore = Math.max(
      0,
      Math.min(100, (1 - (hhi - 1 / 3) / (1 - 1 / 3)) * 100)
    );

    const accessibilityScore =
      0.45 * d.portRailAccessScore + 0.35 * d.roadDensityIndex + 0.2 * d.powerWaterReadiness;

    // Composite Economic Risk Score (Chapter 25.6)
    const econVuln = 100 - economic;
    const agriExposure = 0.6 * d.rainfallVariabilityRisk + 0.4 * d.agricultureSharePct;
    const indVuln = 100 - industrial;
    const infraGap = 100 - infrastructure;
    const marketConstraint = 100 - marketAccess;
    const compositeRiskScore =
      0.25 * econVuln +
      0.2 * agriExposure +
      0.2 * indVuln +
      0.2 * infraGap +
      0.15 * marketConstraint;

    const riskLevel: 'Low' | 'Medium' | 'High' | 'Critical' =
      compositeRiskScore >= 62
        ? 'Critical'
        : compositeRiskScore >= 46
        ? 'High'
        : compositeRiskScore >= 32
        ? 'Medium'
        : 'Low';

    // Deterministic Rule-Based Archetype Grouping (placeholder pending Phase 4 K-Means ML)
    let clusterId = 1;
    let clusterLabel = 'Balanced Diversified Economies';
    if (d.manufacturingIndex >= 78 && d.portRailAccessScore >= 82) {
      clusterId = 0;
      clusterLabel = 'Port-Industrial & Urban Anchors';
    } else if (d.agricultureSharePct >= 38 && d.irrigationCoveragePct >= 75) {
      clusterId = 1;
      clusterLabel = 'High-Yield Delta Agro-Aqua Hubs';
    } else if (d.rainfallVariabilityRisk >= 56 && d.manufacturingIndex >= 62) {
      clusterId = 2;
      clusterLabel = 'Emerging Rayalaseema Industrial & RE Belt';
    } else if (deiScore < 52) {
      clusterId = 3;
      clusterLabel = 'Priority Rural & Tribal Development Zone';
    } else {
      clusterId = 4;
      clusterLabel = 'Balanced Regional Growth Corridors';
    }

    // Composite 2D structural projection (Axis 1: Urban-Industrial-Income, Axis 2: Agro-Irrigation)
    const pc1 = Number(((economic * 0.45 + industrial * 0.35 + marketAccess * 0.2 - 58) / 14).toFixed(2));
    const pc2 = Number(((agriculture * 0.6 + d.irrigationCoveragePct * 0.4 - 68) / 14).toFixed(2));

    const zScoreGrowth = stdGrowth > 0 ? (d.realGrowthPct - meanGrowth) / stdGrowth : 0;
    const isAnomaly = Math.abs(zScoreGrowth) >= 1.55 || d.rainfallVariabilityRisk >= 72 || deiScore < 44;
    let anomalyReason: string | undefined;
    if (d.realGrowthPct >= meanGrowth + 1.55 * stdGrowth) {
      anomalyReason = 'High-velocity expansion outlier (+1.55σ above state real growth mean)';
    } else if (d.realGrowthPct <= meanGrowth - 1.55 * stdGrowth) {
      anomalyReason = 'Structural growth lag outlier (-1.55σ below state real growth mean)';
    } else if (d.rainfallVariabilityRisk >= 72) {
      anomalyReason = 'Elevated semi-arid rainfall variability & irrigation exposure';
    } else if (deiScore < 44) {
      anomalyReason = 'Priority infrastructure & connectivity deficit flag';
    }

    return {
      district: d,
      deiScore: Number(deiScore.toFixed(1)),
      rank: 0,
      devClass: 'Class B' as DevelopmentClass,
      dimScores: {
        economic: Number(economic.toFixed(1)),
        agriculture: Number(agriculture.toFixed(1)),
        industrial: Number(industrial.toFixed(1)),
        humanDev: Number(humanDev.toFixed(1)),
        infrastructure: Number(infrastructure.toFixed(1)),
        marketAccess: Number(marketAccess.toFixed(1)),
      },
      hhi: Number(hhi.toFixed(3)),
      diversificationScore: Number(diversificationScore.toFixed(1)),
      accessibilityScore: Number(accessibilityScore.toFixed(1)),
      compositeRiskScore: Number(compositeRiskScore.toFixed(1)),
      riskLevel,
      clusterId,
      clusterLabel,
      pcaCoords: [pc1, pc2] as [number, number],
      shapContributions: [] as Array<{ feature: string; value: number; impact: number }>,
      zScoreGrowth: Number(zScoreGrowth.toFixed(2)),
      isAnomaly,
      anomalyReason,
    };
  });

  // Compute state means for exact linear additive DEI feature attribution (baseline phi_0 = state mean DEI)
  const meanDims = {
    economic: rawItems.reduce((s, x) => s + x.dimScores.economic, 0) / rawItems.length,
    agriculture: rawItems.reduce((s, x) => s + x.dimScores.agriculture, 0) / rawItems.length,
    industrial: rawItems.reduce((s, x) => s + x.dimScores.industrial, 0) / rawItems.length,
    humanDev: rawItems.reduce((s, x) => s + x.dimScores.humanDev, 0) / rawItems.length,
    infrastructure: rawItems.reduce((s, x) => s + x.dimScores.infrastructure, 0) / rawItems.length,
    marketAccess: rawItems.reduce((s, x) => s + x.dimScores.marketAccess, 0) / rawItems.length,
  };

  // Sort for dense rank & Class A-D assignment
  const sorted = [...rawItems].sort((a, b) => b.deiScore - a.deiScore);
  const rankMap = new Map<string, number>();
  sorted.forEach((item, idx) => rankMap.set(item.district.id, idx + 1));

  return rawItems.map((item) => {
    const rank = rankMap.get(item.district.id) ?? 26;
    const devClass: DevelopmentClass =
      item.deiScore >= 72
        ? 'Class A'
        : item.deiScore >= 60
        ? 'Class B'
        : item.deiScore >= 50
        ? 'Class C'
        : 'Class D';

    const shapContributions = [
      {
        feature: 'Economic Output & PCI',
        value: item.dimScores.economic,
        impact: Number(((item.dimScores.economic - meanDims.economic) * normW.economic).toFixed(2)),
      },
      {
        feature: 'Industrial & MSME Base',
        value: item.dimScores.industrial,
        impact: Number(((item.dimScores.industrial - meanDims.industrial) * normW.industrial).toFixed(2)),
      },
      {
        feature: 'Agriculture & Livestock',
        value: item.dimScores.agriculture,
        impact: Number(((item.dimScores.agriculture - meanDims.agriculture) * normW.agriculture).toFixed(2)),
      },
      {
        feature: 'Human Development',
        value: item.dimScores.humanDev,
        impact: Number(((item.dimScores.humanDev - meanDims.humanDev) * normW.humanDev).toFixed(2)),
      },
      {
        feature: 'Infrastructure Readiness',
        value: item.dimScores.infrastructure,
        impact: Number(((item.dimScores.infrastructure - meanDims.infrastructure) * normW.infrastructure).toFixed(2)),
      },
      {
        feature: 'Market & Port Access',
        value: item.dimScores.marketAccess,
        impact: Number(((item.dimScores.marketAccess - meanDims.marketAccess) * normW.marketAccess).toFixed(2)),
      },
    ].sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact));

    return {
      ...item,
      rank,
      devClass,
      shapContributions,
    };
  });
}

/**
 * Chapter 41.5: Global Moran's I Spatial Autocorrelation
 * Computes spatial clustering statistic directly on the 26-district contiguity graph.
 */
export function computeMoransI(
  items: ComputedDistrictAnalytics[],
  extractor: (item: ComputedDistrictAnalytics) => number
): { moransI: number; interpretation: string; edgeCount: number } {
  const n = items.length;
  const valMap = new Map<string, number>();
  items.forEach((it) => valMap.set(it.district.id, extractor(it)));

  const values = items.map(extractor);
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const denom = values.reduce((acc, x) => acc + Math.pow(x - mean, 2), 0);

  if (denom === 0) {
    return { moransI: 0, interpretation: 'Uniform distribution', edgeCount: 0 };
  }

  let s0 = 0;
  let num = 0;
  items.forEach((it) => {
    const xi = extractor(it) - mean;
    it.district.neighbors.forEach((nbrId) => {
      const nbrVal = valMap.get(nbrId);
      if (nbrVal !== undefined) {
        s0 += 1;
        num += xi * (nbrVal - mean);
      }
    });
  });

  const moransI = s0 > 0 ? (n / s0) * (num / denom) : 0;
  let interpretation = 'Near-random spatial dispersion';
  if (moransI >= 0.3) interpretation = 'Strong positive spatial clustering (corridor effect)';
  else if (moransI >= 0.12) interpretation = 'Moderate positive spatial autocorrelation';
  else if (moransI <= -0.15) interpretation = 'Negative spatial dispersion (core-periphery contrast)';

  return {
    moransI: Number(moransI.toFixed(3)),
    interpretation,
    edgeCount: Math.round(s0 / 2),
  };
}

/**
 * Chapter 26.4: Sector-Specific Investment Opportunity Score (IOS)
 */
export function computeInvestmentOpportunityScore(
  item: ComputedDistrictAnalytics,
  sector: InvestmentSector
): number {
  const w = sector.weights;
  const d = item.dimScores;
  const score =
    w.economic * d.economic +
    w.agriculture * d.agriculture +
    w.industrial * d.industrial +
    w.infrastructure * d.infrastructure +
    w.marketAccess * d.marketAccess +
    w.humanDev * d.humanDev;
  return Number(Math.min(98, Math.max(20, score)).toFixed(1));
}

/**
 * Chapter 27: Financial Analytics Engine (CAPEX, OPEX, NPV, IRR, Payback, DSCR)
 */
export function computeFinancialFeasibility(input: FinancialProjectInput): FinancialResult {
  const {
    capexCr,
    annualRevenueCr,
    annualOpexCr,
    discountRatePct,
    projectLifeYears,
    debtSharePct,
    interestRatePct,
    capacityUtilisationPct,
    revenueGrowthPct,
  } = input;

  const r = discountRatePct / 100;
  const debtPrincipal = (capexCr * debtSharePct) / 100;
  const annualPrincipal = projectLifeYears > 0 ? debtPrincipal / Math.min(projectLifeYears, 8) : 0;
  const interestRate = interestRatePct / 100;

  let remainingDebt = debtPrincipal;
  let cumulativeCf = -capexCr;
  let cumulativeDiscCf = -capexCr;
  let simplePaybackYears: number | null = null;
  let discountedPaybackYears: number | null = null;
  let totalDiscountedCf = 0;
  let dscrSum = 0;
  let dscrCount = 0;

  const cashFlows: CashFlowRow[] = [];
  const cfSeries: number[] = [-capexCr];

  for (let t = 1; t <= projectLifeYears; t++) {
    const rampFactor = t === 1 ? 0.85 : t === 2 ? 0.94 : 1.0;
    const rev =
      annualRevenueCr *
      (capacityUtilisationPct / 100) *
      rampFactor *
      Math.pow(1 + revenueGrowthPct / 100, t - 1);
    const opex = annualOpexCr * Math.pow(1 + 0.035, t - 1) * (0.35 + 0.65 * (capacityUtilisationPct / 100));
    const ebitda = rev - opex;

    const depreciation = capexCr / projectLifeYears;

    // Debt service & true after-tax Cash Flow Available for Debt Service (CFADS) for DSCR
    const interest = remainingDebt * interestRate;
    const principalPay = remainingDebt > 0 ? Math.min(remainingDebt, annualPrincipal) : 0;
    const debtService = interest + principalPay;
    remainingDebt = Math.max(0, remainingDebt - principalPay);

    const leveredEbt = ebitda - depreciation - interest;
    const cashTaxWithDebt = leveredEbt > 0 ? leveredEbt * 0.22 : 0;
    const cfads = ebitda - cashTaxWithDebt;

    if (debtService > 0.01) {
      dscrSum += cfads / debtService;
      dscrCount += 1;
    }

    // Unlevered Free Cash Flow to Firm (FCFF) discounted at WACC (no double-counting interest tax shield)
    const ebit = ebitda - depreciation;
    const unleveredTax = ebit > 0 ? ebit * 0.22 : 0;
    const netCf = ebitda - unleveredTax;

    const discCf = netCf / Math.pow(1 + r, t);
    totalDiscountedCf += discCf;

    const prevCum = cumulativeCf;
    cumulativeCf += netCf;
    if (simplePaybackYears === null && cumulativeCf >= 0 && netCf > 0) {
      simplePaybackYears = Number((t - 1 + Math.abs(prevCum) / netCf).toFixed(2));
    }

    const prevDiscCum = cumulativeDiscCf;
    cumulativeDiscCf += discCf;
    if (discountedPaybackYears === null && cumulativeDiscCf >= 0 && discCf > 0) {
      discountedPaybackYears = Number((t - 1 + Math.abs(prevDiscCum) / discCf).toFixed(2));
    }

    cfSeries.push(netCf);
    cashFlows.push({
      year: t,
      revenueCr: Number(rev.toFixed(2)),
      opexCr: Number(opex.toFixed(2)),
      ebitdaCr: Number(ebitda.toFixed(2)),
      debtServiceCr: Number(debtService.toFixed(2)),
      netCashFlowCr: Number(netCf.toFixed(2)),
      discountedCfCr: Number(discCf.toFixed(2)),
      cumulativeCfCr: Number(cumulativeCf.toFixed(2)),
    });
  }

  const npvCr = Number((totalDiscountedCf - capexCr).toFixed(2));

  // Bisection IRR solver in [-0.4, 1.5]
  const npvAt = (rate: number) =>
    cfSeries.reduce((acc, cf, idx) => acc + cf / Math.pow(1 + rate, idx), 0);

  let irrPct: number | null = null;
  let lo = -0.35;
  let hi = 1.25;
  if (npvAt(lo) > 0 && npvAt(hi) < 0) {
    for (let iter = 0; iter < 50; iter++) {
      const mid = (lo + hi) / 2;
      if (npvAt(mid) > 0) lo = mid;
      else hi = mid;
    }
    irrPct = Number((((lo + hi) / 2) * 100).toFixed(2));
  }

  const yr3 = cashFlows[Math.min(2, cashFlows.length - 1)];
  const operatingMarginPct = yr3 && yr3.revenueCr > 0 ? Number(((yr3.ebitdaCr / yr3.revenueCr) * 100).toFixed(1)) : 0;
  const avgDscr = dscrCount > 0 ? Number((dscrSum / dscrCount).toFixed(2)) : 0;
  const totalNetProfit = cashFlows.reduce((s, r) => s + r.netCashFlowCr, 0) - capexCr;
  const roiPct = capexCr > 0 ? Number(((totalNetProfit / capexCr) * 100).toFixed(1)) : 0;

  return {
    npvCr,
    irrPct,
    simplePaybackYears,
    discountedPaybackYears,
    operatingMarginPct,
    avgDscr,
    roiPct,
    cashFlows,
  };
}

/**
 * Seeded PRNG (Mulberry32) for reproducible Monte Carlo runs (Chapter 29.7)
 */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rand: () => number, mean: number, std: number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}

export function runMonteCarloSimulation(
  baseInput: FinancialProjectInput,
  config: MonteCarloConfig
): MonteCarloResult {
  const rand = mulberry32(config.seed);
  const npvs: number[] = [];

  for (let i = 0; i < config.iterations; i++) {
    // Correlated macro shock (inflation affects both revenue & opex slightly)
    const macroInflationShock = sampleNormal(rand, 0, 0.025);
    const capexMult = Math.max(0.7, sampleNormal(rand, 1.0, config.capexStdPct / 100));
    const revMult = Math.max(0.55, sampleNormal(rand, 1.0 + macroInflationShock * 0.4, config.revenueStdPct / 100));
    const opexMult = Math.max(0.65, sampleNormal(rand, 1.0 + macroInflationShock * 0.7, config.opexStdPct / 100));
    const rateDelta = (rand() * 2 - 1) * config.discountRateRangePct;

    const simRes = computeFinancialFeasibility({
      ...baseInput,
      capexCr: baseInput.capexCr * capexMult,
      annualRevenueCr: baseInput.annualRevenueCr * revMult,
      annualOpexCr: baseInput.annualOpexCr * opexMult,
      discountRatePct: Math.max(5, baseInput.discountRatePct + rateDelta),
    });
    npvs.push(simRes.npvCr);
  }

  npvs.sort((a, b) => a - b);
  const n = npvs.length;
  const meanNpvCr = Number((npvs.reduce((s, v) => s + v, 0) / n).toFixed(2));
  const medianNpvCr = Number(npvs[Math.floor(n * 0.5)].toFixed(2));
  const p10NpvCr = Number(npvs[Math.floor(n * 0.1)].toFixed(2));
  const p90NpvCr = Number(npvs[Math.floor(n * 0.9)].toFixed(2));
  const minNpvCr = Number(npvs[0].toFixed(2));
  const maxNpvCr = Number(npvs[n - 1].toFixed(2));
  const probPositivePct = Number(((npvs.filter((v) => v > 0).length / n) * 100).toFixed(1));

  // Build 14 histogram bins
  const binCount = 14;
  const span = Math.max(1, maxNpvCr - minNpvCr);
  const binWidth = span / binCount;
  const histogram = Array.from({ length: binCount }, (_, idx) => {
    const start = minNpvCr + idx * binWidth;
    const end = start + binWidth;
    const mid = (start + end) / 2;
    const count = npvs.filter((v) => (idx === binCount - 1 ? v >= start && v <= end : v >= start && v < end)).length;
    return {
      binLabel: `₹${Math.round(mid)}Cr`,
      count,
      isPositive: mid >= 0,
    };
  });

  // One-way Tornado Sensitivity (±15% parameter shock)
  const baseNpv = computeFinancialFeasibility(baseInput).npvCr;
  const tornado = [
    {
      factor: 'Annual Revenue (±15%)',
      lowImpactCr: Number(
        (computeFinancialFeasibility({ ...baseInput, annualRevenueCr: baseInput.annualRevenueCr * 0.85 }).npvCr - baseNpv).toFixed(1)
      ),
      highImpactCr: Number(
        (computeFinancialFeasibility({ ...baseInput, annualRevenueCr: baseInput.annualRevenueCr * 1.15 }).npvCr - baseNpv).toFixed(1)
      ),
    },
    {
      factor: 'Operating Expenditure (±15%)',
      lowImpactCr: Number(
        (computeFinancialFeasibility({ ...baseInput, annualOpexCr: baseInput.annualOpexCr * 1.15 }).npvCr - baseNpv).toFixed(1)
      ),
      highImpactCr: Number(
        (computeFinancialFeasibility({ ...baseInput, annualOpexCr: baseInput.annualOpexCr * 0.85 }).npvCr - baseNpv).toFixed(1)
      ),
    },
    {
      factor: 'Capital Expenditure (±15%)',
      lowImpactCr: Number(
        (computeFinancialFeasibility({ ...baseInput, capexCr: baseInput.capexCr * 1.15 }).npvCr - baseNpv).toFixed(1)
      ),
      highImpactCr: Number(
        (computeFinancialFeasibility({ ...baseInput, capexCr: baseInput.capexCr * 0.85 }).npvCr - baseNpv).toFixed(1)
      ),
    },
    {
      factor: 'Discount Rate (±200 bps)',
      lowImpactCr: Number(
        (computeFinancialFeasibility({ ...baseInput, discountRatePct: baseInput.discountRatePct + 2 }).npvCr - baseNpv).toFixed(1)
      ),
      highImpactCr: Number(
        (computeFinancialFeasibility({ ...baseInput, discountRatePct: Math.max(5, baseInput.discountRatePct - 2) }).npvCr - baseNpv).toFixed(1)
      ),
    },
  ];

  return {
    meanNpvCr,
    medianNpvCr,
    p10NpvCr,
    p90NpvCr,
    probPositivePct,
    minNpvCr,
    maxNpvCr,
    histogram,
    tornado,
  };
}

/**
 * Chapter 28 & 30: Economic Digital Twin & 2034 / 2047 Conditional Scenario Simulator
 */
export interface TwinScenarioParams {
  scenarioPreset: 'baseline' | 'optimistic' | 'constrained' | 'custom';
  industrialBoostPct: number; // -2 to +4 pp
  agriProductivityBoostPct: number; // -1.5 to +3 pp
  infraConnectivityBoost: number; // 0 to +25 pts
  populationGrowthPct: number; // 0.3 to 1.4%
}

export interface TwinProjectionPoint {
  year: number;
  type: 'Historical Baseline' | 'Modelled Scenario';
  baselineGddpCr: number;
  simulatedGddpCr: number;
  lowerBandCr: number;
  upperBandCr: number;
  bandSpreadCr: number;
  simulatedPciRs: number;
  agriSharePct: number;
  industrySharePct: number;
  servicesSharePct: number;
}

export function simulateDistrictDigitalTwin(
  district: DistrictRecord,
  params: TwinScenarioParams
): TwinProjectionPoint[] {
  const points: TwinProjectionPoint[] = [];

  // Historical points 2019–2025
  for (const h of district.history) {
    const totalGva = h.agriGvaCr + h.industryGvaCr + h.servicesGvaCr;
    points.push({
      year: h.year,
      type: 'Historical Baseline',
      baselineGddpCr: h.gddpCurrentCr,
      simulatedGddpCr: h.gddpCurrentCr,
      lowerBandCr: h.gddpCurrentCr,
      upperBandCr: h.gddpCurrentCr,
      bandSpreadCr: 0,
      simulatedPciRs: h.pciRs,
      agriSharePct: Number(((h.agriGvaCr / totalGva) * 100).toFixed(1)),
      industrySharePct: Number(((h.industryGvaCr / totalGva) * 100).toFixed(1)),
      servicesSharePct: Number(((h.servicesGvaCr / totalGva) * 100).toFixed(1)),
    });
  }

  // Project 2026–2047 anchored cleanly to 2025 baseline values (prevents single-year PCI step jump)
  const baseRealRate = district.realGrowthPct / 100;
  const baseGddp0 = district.gddpCurrentCr;
  const basePop0 = district.populationLakhs;
  const basePci0 = district.perCapitaIncomeRs;

  let agriGva = (district.gddpCurrentCr * 0.91 * district.agricultureSharePct) / 100;
  let indGva = (district.gddpCurrentCr * 0.91 * district.industrySharePct) / 100;
  let servGva = (district.gddpCurrentCr * 0.91 * district.servicesSharePct) / 100;
  let baseGddp = district.gddpCurrentCr;
  let popLakhs = district.populationLakhs;

  const infraMultiplier = 1 + (params.infraConnectivityBoost / 100) * 0.08;

  for (let year = 2026; year <= 2047; year++) {
    const t = year - 2025;
    // Slight natural convergence tapering after 2035
    const taper = year > 2035 ? 0.94 : 1.0;

    const agriRate = Math.max(0.015, (0.048 + params.agriProductivityBoostPct / 100) * taper);
    const indRate = Math.max(0.02, (baseRealRate + 0.012 + params.industrialBoostPct / 100) * infraMultiplier * taper);
    const servRate = Math.max(0.025, (baseRealRate + 0.016 + params.industrialBoostPct * 0.005) * taper);

    agriGva *= 1 + agriRate;
    indGva *= 1 + indRate;
    servGva *= 1 + servRate;

    const simTotalGva = agriGva + indGva + servGva;
    const simGddp = simTotalGva / 0.91;
    baseGddp *= 1 + baseRealRate * taper;
    popLakhs *= 1 + params.populationGrowthPct / 100;

    // Widening horizon uncertainty band (Chapter 21.7 & 28.4)
    const spread = Math.min(0.28, 0.018 * Math.sqrt(t) * 2.1);
    const lowerBandCr = Math.round(simGddp * (1 - spread));
    const upperBandCr = Math.round(simGddp * (1 + spread));

    // Scale PCI continuously from base-year reported PCI using GDDP growth relative to population growth
    const gddpIndex = baseGddp0 > 0 ? simGddp / baseGddp0 : 1;
    const popIndex = basePop0 > 0 ? popLakhs / basePop0 : 1;
    const simPci = Math.round((basePci0 * gddpIndex) / popIndex);

    points.push({
      year,
      type: 'Modelled Scenario',
      baselineGddpCr: Math.round(baseGddp),
      simulatedGddpCr: Math.round(simGddp),
      lowerBandCr,
      upperBandCr,
      bandSpreadCr: Math.max(0, upperBandCr - lowerBandCr),
      simulatedPciRs: simPci,
      agriSharePct: Number(((agriGva / simTotalGva) * 100).toFixed(1)),
      industrySharePct: Number(((indGva / simTotalGva) * 100).toFixed(1)),
      servicesSharePct: Number(((servGva / simTotalGva) * 100).toFixed(1)),
    });
  }

  return points;
}

export function formatInrCrore(value: number): string {
  if (Math.abs(value) >= 100000) {
    return `₹${(value / 100000).toFixed(2)} L Cr`;
  }
  return `₹${value.toLocaleString('en-IN')} Cr`;
}

export function formatInr(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}
