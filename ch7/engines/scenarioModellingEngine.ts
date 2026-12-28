import { ScenarioConfigSchema } from '../core/types';
import type {
  InvestmentSectorId,
  ScenarioConfigInput,
  ScenarioProjectionResult,
  ScenarioYearPoint,
} from '../core/types';

export interface ScenarioBaselineTarget {
  districtId: string;
  districtName: string;
  base2023_24GddpCr: number;
  region: string;
}

const SECTOR_METADATA: Record<
  InvestmentSectorId,
  {
    name: string;
    defaultJobsPerCr: number;
    capitalOutputRatio: number; // Illustrative ICOR assumption
    indirectJobsRatio: number;
    sectoralGrowthBonusPct: number;
  }
> = {
  agriculture_allied_dairy: {
    name: 'Agriculture, Dairy & Allied Value Chains',
    defaultJobsPerCr: 42,
    capitalOutputRatio: 2.6,
    indirectJobsRatio: 0.65,
    sectoralGrowthBonusPct: 0.4,
  },
  industrial_manufacturing: {
    name: 'Industrial & Manufacturing Clusters',
    defaultJobsPerCr: 22,
    capitalOutputRatio: 3.4,
    indirectJobsRatio: 0.85,
    sectoralGrowthBonusPct: 0.5,
  },
  services_it_digital: {
    name: 'Services, IT/ITeS & Urban Trade',
    defaultJobsPerCr: 34,
    capitalOutputRatio: 2.1,
    indirectJobsRatio: 0.55,
    sectoralGrowthBonusPct: 0.6,
  },
  ports_logistics_infra: {
    name: 'Ports, Logistics & Core Infrastructure',
    defaultJobsPerCr: 16,
    capitalOutputRatio: 4.2,
    indirectJobsRatio: 0.95,
    sectoralGrowthBonusPct: 0.45,
  },
  renewable_green_energy: {
    name: 'Renewable Energy & Green Economy',
    defaultJobsPerCr: 14,
    capitalOutputRatio: 4.5,
    indirectJobsRatio: 0.4,
    sectoralGrowthBonusPct: 0.35,
  },
  health_education_social: {
    name: 'Health, Education & Social Infrastructure',
    defaultJobsPerCr: 38,
    capitalOutputRatio: 3.0,
    indirectJobsRatio: 0.45,
    sectoralGrowthBonusPct: 0.25,
  },
  rural_msme_enterprise: {
    name: 'Rural Economy, Handicrafts & MSMEs',
    defaultJobsPerCr: 55,
    capitalOutputRatio: 2.2,
    indirectJobsRatio: 0.5,
    sectoralGrowthBonusPct: 0.3,
  },
};

export const SCENARIO_PRESETS: Record<
  ScenarioConfigInput['scenarioType'],
  {
    baseRealGrowthRatePct: number;
    productivityMultiplier: number;
    uncertainty2034Pct: number;
    uncertainty2047Pct: number;
    realizationFactor: number;
  }
> = {
  Conservative: {
    baseRealGrowthRatePct: 6.2,
    productivityMultiplier: 0.85,
    uncertainty2034Pct: 12,
    uncertainty2047Pct: 24,
    realizationFactor: 0.72, // Reflects 51% historical state capex execution risk
  },
  Baseline: {
    baseRealGrowthRatePct: 7.8,
    productivityMultiplier: 1.0,
    uncertainty2034Pct: 15,
    uncertainty2047Pct: 28,
    realizationFactor: 0.88,
  },
  Optimistic: {
    baseRealGrowthRatePct: 10.2,
    productivityMultiplier: 1.25,
    uncertainty2034Pct: 18,
    uncertainty2047Pct: 35,
    realizationFactor: 1.05,
  },
};

export function getDefaultScenarioConfig(
  scenarioType: ScenarioConfigInput['scenarioType'] = 'Baseline',
  districtId = 'all-26',
  sectorId: InvestmentSectorId = 'industrial_manufacturing'
): ScenarioConfigInput {
  const preset = SCENARIO_PRESETS[scenarioType];
  const sec = SECTOR_METADATA[sectorId];
  return {
    scenarioType,
    districtId,
    sectorId,
    investmentAmountCr: districtId === 'all-26' ? 50000 : 5000,
    publicCapitalSharePct: 30,
    privateCapitalSharePct: 70,
    implementationPeriodYears: 6,
    employmentJobsPerCr: sec.defaultJobsPerCr,
    productivityMultiplier: preset.productivityMultiplier,
    baseRealGrowthRatePct: preset.baseRealGrowthRatePct,
    policyIncentiveSubsidyPct: scenarioType === 'Optimistic' ? 15 : scenarioType === 'Baseline' ? 10 : 5,
  };
}

function runCoreProjection(
  baseOutputCr: number,
  config: ScenarioConfigInput,
  growthRateOverridePct?: number,
  productivityOverride?: number
): {
  series: ScenarioYearPoint[];
  point2034: ScenarioYearPoint;
  point2047: ScenarioYearPoint;
} {
  const preset = SCENARIO_PRESETS[config.scenarioType];
  const sec = SECTOR_METADATA[config.sectorId];

  const annualGrowthPct = growthRateOverridePct ?? config.baseRealGrowthRatePct;
  const prodMult = productivityOverride ?? config.productivityMultiplier;
  // Effective capital mobilization includes incentive-crowded private efficiency capped realistically
  const incentiveBoost = 1 + (config.policyIncentiveSubsidyPct / 100) * 0.25;
  const effectiveInvestmentCr =
    config.investmentAmountCr * preset.realizationFactor * incentiveBoost;

  // Annualized steady-state GVA flow unlocked once capital completes implementation ramp
  // Formula: Incremental Annual Output = (Effective Investment / ICOR) * Productivity Multiplier
  const steadyAnnualContributionCr =
    (effectiveInvestmentCr / sec.capitalOutputRatio) * prodMult;

  const startYear = 2024;
  const endYear = 2047;
  const startRampYear = 2026;
  const implYears = config.implementationPeriodYears;

  const series: ScenarioYearPoint[] = [];

  for (let year = startYear; year <= endYear; year++) {
    const elapsed = year - startYear;
    const baselineOutput = baseOutputCr * Math.pow(1 + annualGrowthPct / 100, elapsed);

    let incremental = 0;
    if (year >= startRampYear) {
      const yearsIntoImpl = year - startRampYear + 1;
      const rampFraction = Math.min(1, yearsIntoImpl / implYears);
      const postImplYears = Math.max(0, year - (startRampYear + implYears - 1));
      // Incremental output compounds modestly with sectoral productivity after completion
      const sectorCompounding = Math.pow(
        1 + (annualGrowthPct + sec.sectoralGrowthBonusPct) / 100,
        postImplYears
      );
      incremental = steadyAnnualContributionCr * rampFraction * sectorCompounding;
    }

    const totalScenario = baselineOutput + incremental;
    // Linearly interpolate uncertainty band from 0% at 2024 -> uncertainty2034Pct at 2034 -> uncertainty2047Pct at 2047
    let uncertaintyPct = 0;
    if (year <= 2034) {
      uncertaintyPct = ((year - startYear) / (2034 - startYear)) * preset.uncertainty2034Pct;
    } else {
      uncertaintyPct =
        preset.uncertainty2034Pct +
        ((year - 2034) / (2047 - 2034)) * (preset.uncertainty2047Pct - preset.uncertainty2034Pct);
    }
    const roundedUncertainty = Math.round(uncertaintyPct * 10) / 10;

    series.push({
      year,
      baselineOutputRealCr: Math.round(baselineOutput),
      scenarioOutputRealCr: Math.round(totalScenario),
      incrementalOutputCr: Math.round(incremental),
      lowBoundCr: Math.round(totalScenario * (1 - roundedUncertainty / 100)),
      highBoundCr: Math.round(totalScenario * (1 + roundedUncertainty / 100)),
      uncertaintyPct: roundedUncertainty,
    });
  }

  const point2034 = series.find((p) => p.year === 2034)!;
  const point2047 = series.find((p) => p.year === 2047)!;
  return { series, point2034, point2047 };
}

/**
 * Deterministic, reproducible, Zod-validated Conditional Investment Scenario Simulator.
 * Computes 2034 and 2047 constant-price FY 2023-24 INR projections with explicit sensitivity
 * and widening uncertainty bounds. Strictly non-guaranteed and non-causal.
 */
export function runInvestmentScenarioModel(
  rawInput: ScenarioConfigInput,
  targets: ScenarioBaselineTarget[],
  state2024_25CapexBeCr = 32713
): ScenarioProjectionResult {
  const parsed = ScenarioConfigSchema.parse(rawInput);

  // Enforce public + private allocation sanity (normalize if user passes non-100 sum)
  const allocSum = parsed.publicCapitalSharePct + parsed.privateCapitalSharePct;
  const publicShare = allocSum > 0 ? (parsed.publicCapitalSharePct / allocSum) * 100 : 30;
  const privateShare = 100 - publicShare;
  const config: ScenarioConfigInput = {
    ...parsed,
    publicCapitalSharePct: Math.round(publicShare * 10) / 10,
    privateCapitalSharePct: Math.round(privateShare * 10) / 10,
  };

  let targetName = 'Andhra Pradesh (All 26 Districts)';
  let baseOutputCr = targets.reduce((sum, t) => sum + t.base2023_24GddpCr, 0);

  if (config.districtId !== 'all-26') {
    const found = targets.find((t) => t.districtId === config.districtId);
    if (!found) {
      throw new Error(`Unknown districtId for scenario simulation: ${config.districtId}`);
    }
    targetName = `${found.districtName} (${found.region})`;
    baseOutputCr = found.base2023_24GddpCr;
  }

  const sec = SECTOR_METADATA[config.sectorId];
  const main = runCoreProjection(baseOutputCr, config);

  const directJobs = Math.round(config.investmentAmountCr * config.employmentJobsPerCr);
  const indirectJobs = Math.round(directJobs * sec.indirectJobsRatio);

  const publicCapitalCr = Math.round((config.investmentAmountCr * config.publicCapitalSharePct) / 100);
  const privateCapitalCr = config.investmentAmountCr - publicCapitalCr;
  const policyIncentiveOutlayCr = Math.round(
    (privateCapitalCr * config.policyIncentiveSubsidyPct) / 100
  );
  const annualizedDeploymentCr = Math.round(
    config.investmentAmountCr / config.implementationPeriodYears
  );

  // 4-case one-way & combined sensitivity analysis
  const sensitivitySpecs = [
    { label: 'Downside Growth (-1.5 pp CAGR)', gDelta: -1.5, pDelta: 0 },
    { label: 'Lower Capital Productivity (-20%)', gDelta: 0, pDelta: -20 },
    { label: 'Configured Base Case', gDelta: 0, pDelta: 0 },
    { label: 'Higher Capital Productivity (+20%)', gDelta: 0, pDelta: 20 },
    { label: 'Upside Growth (+1.5 pp CAGR)', gDelta: 1.5, pDelta: 0 },
  ];

  const sensitivityAnalysis = sensitivitySpecs.map((s) => {
    const g = Math.max(2, config.baseRealGrowthRatePct + s.gDelta);
    const p = Math.max(0.5, config.productivityMultiplier * (1 + s.pDelta / 100));
    const res = runCoreProjection(baseOutputCr, config, g, p);
    return {
      caseLabel: s.label,
      growthDeltaPct: s.gDelta,
      productivityDeltaPct: s.pDelta,
      output2034Cr: res.point2034.scenarioOutputRealCr,
      output2047Cr: res.point2047.scenarioOutputRealCr,
      incremental2047Cr: res.point2047.incrementalOutputCr,
    };
  });

  const riskFactors: string[] = [
    'State Fiscal Headroom Risk: AP fiscal deficit averaged 4.0%–4.6% of GSDP (above 3.5% FRBM norm), constraining direct public capital outlay.',
    'Capital Execution Risk: Historical state capital outlay execution averaged 51% of budgeted targets (2017–2023), creating schedule slippage exposure.',
    'Calibration Limitation: Fewer than 3 annual post-2022 official DES 26-district GDDP observations exist; ICOR and employment elasticities are explicit user-configurable assumptions rather than district Input-Output coefficients.',
  ];
  if (publicCapitalCr + policyIncentiveOutlayCr > state2024_25CapexBeCr * 0.25) {
    riskFactors.push(
      `High Public Fiscal Concentration: Public outlay plus incentives (Rs ${(publicCapitalCr + policyIncentiveOutlayCr).toLocaleString('en-IN')} Cr) exceeds 25% of AP's entire FY 2024–25 BE State Capital Outlay (Rs ${state2024_25CapexBeCr.toLocaleString('en-IN')} Cr).`
    );
  }

  return {
    config,
    targetName,
    sectorName: sec.name,
    base2023_24OutputCr: baseOutputCr,
    conditionalDisclaimer:
      'CONDITIONAL SCENARIO PROJECTION ONLY: All 2034 and 2047 figures are illustrative constant-price FY 2023–24 calculations conditional on user-specified investment, productivity, and growth assumptions. They are NOT guaranteed or causal economic forecasts.',
    projection2034: {
      projectedOutputRealCr: main.point2034.scenarioOutputRealCr,
      baselineWithoutInterventionCr: main.point2034.baselineOutputRealCr,
      incrementalContributionCr: main.point2034.incrementalOutputCr,
      lowBoundCr: main.point2034.lowBoundCr,
      highBoundCr: main.point2034.highBoundCr,
      uncertaintyPct: main.point2034.uncertaintyPct,
    },
    projection2047: {
      projectedOutputRealCr: main.point2047.scenarioOutputRealCr,
      baselineWithoutInterventionCr: main.point2047.baselineOutputRealCr,
      incrementalContributionCr: main.point2047.incrementalOutputCr,
      lowBoundCr: main.point2047.lowBoundCr,
      highBoundCr: main.point2047.highBoundCr,
      uncertaintyPct: main.point2047.uncertaintyPct,
    },
    indicativeEmploymentPotential: {
      directJobs,
      indirectJobsEstimate: indirectJobs,
      totalIndicativeJobs: directJobs + indirectJobs,
      assumptionDisclosure: `Indicative estimate based on ${config.employmentJobsPerCr} direct jobs/Rs Cr and ${sec.indirectJobsRatio}x indirect multiplier; official 26-district PLFS/ASI labour data remain pending.`,
    },
    capitalRequirements: {
      totalInvestmentCr: config.investmentAmountCr,
      publicCapitalCr,
      privateCapitalCr,
      policyIncentiveOutlayCr,
      annualizedDeploymentCr,
      fiscalContextShareOf2024_25CapexPct:
        Math.round(((publicCapitalCr + policyIncentiveOutlayCr) / state2024_25CapexBeCr) * 1000) / 10,
    },
    sectoralGrowthAssumedPct:
      Math.round((config.baseRealGrowthRatePct + sec.sectoralGrowthBonusPct) * 100) / 100,
    trajectorySeries: main.series,
    sensitivityAnalysis,
    riskFactors,
  };
}
