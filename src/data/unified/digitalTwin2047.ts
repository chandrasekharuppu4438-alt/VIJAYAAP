import type { ComputedDistrictAnalytics } from '../../types/economic';
import { createSeededRng } from '../../ml/mlCore';
import { simulateDistrictDigitalTwin } from '../../utils/analytics';
import { resolveCanonicalDistrictId } from './administrativeStandard';
import type { UnifiedProvenanceClassification } from './canonicalTypes';
import { defaultUnifiedDataService } from './unifiedDataService';

export type DigitalTwinScenarioId =
  | 'business_as_usual'
  | 'accelerated_development'
  | 'high_investment'
  | 'agriculture_transformation'
  | 'industrial_growth'
  | 'green_growth'
  | 'fiscal_constraint'
  | 'custom';

export type TargetClassification =
  | 'official_government_target'
  | 'project_defined_target'
  | 'scenario_assumption'
  | 'not_yet_defined';

export interface BaselineVariableRecord {
  indicatorId: string;
  label: string;
  baselineValue: number | null;
  unit: string;
  referenceYear: string;
  source: string;
  provenance: UnifiedProvenanceClassification;
  datasetVersion: string;
  validationStatus: 'validated' | 'pending' | 'unverified' | 'missing';
}

export interface Target2047Record {
  targetId: string;
  label: string;
  targetValueFormatted: string;
  horizonYear: number;
  classification: TargetClassification;
  sourceEvidence: string;
}

export interface TwinScenarioDefinition {
  id: DigitalTwinScenarioId;
  label: string;
  description: string;
  industrialBoostPct: number;
  agriProductivityBoostPct: number;
  infraConnectivityBoost: number;
  populationGrowthPct: number;
  fiscalCapexConstraintPct: number; // max annual capex-to-GDDP %
  modelVersion: string;
  scenarioProvenance: 'ESTIMATED';
}

export const TARGET_2047_REGISTRY: Target2047Record[] = [
  {
    targetId: 'TGT-2047-GSDP',
    label: 'Statewide 2047 GSDP Aspiration',
    targetValueFormatted: 'USD 2.4 Trillion (204.0 Lakh Cr at 85 INR/USD)',
    horizonYear: 2047,
    classification: 'project_defined_target',
    sourceEvidence: 'Swarna Andhra 2047 Vision Framework (Project-calibrated benchmark; G.O. verification pending)',
  },
  {
    targetId: 'TGT-2047-PCI',
    label: 'Statewide 2047 Per Capita Income Aspiration',
    targetValueFormatted: 'USD 42,000 (~INR 35.7 Lakh)',
    horizonYear: 2047,
    classification: 'scenario_assumption',
    sourceEvidence: 'Derived scenario aspiration in vision2047Engine.ts',
  },
  {
    targetId: 'TGT-2047-FISCAL',
    label: 'District-Level 2047 Fiscal Deficit Ceiling',
    targetValueFormatted: 'Not Yet Defined (District Fiscal Actuals Missing)',
    horizonYear: 2047,
    classification: 'not_yet_defined',
    sourceEvidence: 'District-level fiscal deficit actuals are MISSING in DS-001.',
  },
];

export const DIGITAL_TWIN_SCENARIOS: Record<DigitalTwinScenarioId, TwinScenarioDefinition> = {
  business_as_usual: {
    id: 'business_as_usual',
    label: 'Business as Usual (BAU)',
    description: 'Continues 2024–25 calibrated trend without additional policy or investment boosts.',
    industrialBoostPct: 0,
    agriProductivityBoostPct: 0,
    infraConnectivityBoost: 0,
    populationGrowthPct: 0.7,
    fiscalCapexConstraintPct: 4.0,
    modelVersion: 'twin-2047-v2',
    scenarioProvenance: 'ESTIMATED',
  },
  accelerated_development: {
    id: 'accelerated_development',
    label: 'Accelerated Development',
    description: 'Broad-based industrial, agricultural, and infrastructure connectivity expansion.',
    industrialBoostPct: 3.0,
    agriProductivityBoostPct: 2.0,
    infraConnectivityBoost: 22,
    populationGrowthPct: 0.75,
    fiscalCapexConstraintPct: 6.5,
    modelVersion: 'twin-2047-v2',
    scenarioProvenance: 'ESTIMATED',
  },
  high_investment: {
    id: 'high_investment',
    label: 'High Investment',
    description: 'Capital-intensive industrial corridor & port-led manufacturing push.',
    industrialBoostPct: 4.2,
    agriProductivityBoostPct: 1.0,
    infraConnectivityBoost: 28,
    populationGrowthPct: 0.8,
    fiscalCapexConstraintPct: 7.5,
    modelVersion: 'twin-2047-v2',
    scenarioProvenance: 'ESTIMATED',
  },
  agriculture_transformation: {
    id: 'agriculture_transformation',
    label: 'Agriculture Transformation',
    description: 'Micro-irrigation, horticulture, and agro-processing value-chain upgrade.',
    industrialBoostPct: 1.2,
    agriProductivityBoostPct: 3.8,
    infraConnectivityBoost: 15,
    populationGrowthPct: 0.7,
    fiscalCapexConstraintPct: 5.0,
    modelVersion: 'twin-2047-v2',
    scenarioProvenance: 'ESTIMATED',
  },
  industrial_growth: {
    id: 'industrial_growth',
    label: 'Industrial Growth',
    description: 'Manufacturing & SEZ cluster acceleration with moderate agri growth.',
    industrialBoostPct: 3.6,
    agriProductivityBoostPct: 0.8,
    infraConnectivityBoost: 20,
    populationGrowthPct: 0.75,
    fiscalCapexConstraintPct: 6.0,
    modelVersion: 'twin-2047-v2',
    scenarioProvenance: 'ESTIMATED',
  },
  green_growth: {
    id: 'green_growth',
    label: 'Green Growth',
    description: 'Clean energy grid, pumped-hydro, and sustainable productivity transition.',
    industrialBoostPct: 2.4,
    agriProductivityBoostPct: 2.2,
    infraConnectivityBoost: 18,
    populationGrowthPct: 0.65,
    fiscalCapexConstraintPct: 5.5,
    modelVersion: 'twin-2047-v2',
    scenarioProvenance: 'ESTIMATED',
  },
  fiscal_constraint: {
    id: 'fiscal_constraint',
    label: 'Fiscal Constraint',
    description: 'Conservative capex ceiling & slower connectivity expansion.',
    industrialBoostPct: -0.8,
    agriProductivityBoostPct: -0.3,
    infraConnectivityBoost: 4,
    populationGrowthPct: 0.65,
    fiscalCapexConstraintPct: 3.0,
    modelVersion: 'twin-2047-v2',
    scenarioProvenance: 'ESTIMATED',
  },
  custom: {
    id: 'custom',
    label: 'Custom Scenario',
    description: 'User-defined assumption parameters.',
    industrialBoostPct: 1.5,
    agriProductivityBoostPct: 1.0,
    infraConnectivityBoost: 10,
    populationGrowthPct: 0.7,
    fiscalCapexConstraintPct: 5.0,
    modelVersion: 'twin-2047-v2',
    scenarioProvenance: 'ESTIMATED',
  },
};

export function build2047BaselineRegistry(
  analytics: ComputedDistrictAnalytics[],
  districtId: string
): BaselineVariableRecord[] {
  const resolved = resolveCanonicalDistrictId(districtId) ?? analytics[0].district.id;
  const row = analytics.find((a) => a.district.id === resolved) ?? analytics[0];
  const datasetVersion = defaultUnifiedDataService.getDatasetVersionInfo().datasetVersion;

  return [
    {
      indicatorId: 'IND-ECON-GDDP-CUR',
      label: `${row.district.name} GDDP (2024–25)`,
      baselineValue: row.district.gddpCurrentCr,
      unit: 'INR Crore',
      referenceYear: '2024-25',
      source: 'AP DES Analytical Baseline (DS-001)',
      provenance: 'ILLUSTRATIVE',
      datasetVersion,
      validationStatus: 'unverified',
    },
    {
      indicatorId: 'IND-ECON-PCI',
      label: `${row.district.name} Per Capita Income`,
      baselineValue: row.district.perCapitaIncomeRs,
      unit: 'INR / Person / Yr',
      referenceYear: '2024-25 (2011 Pop Scale)',
      source: 'AP DES Baseline (25/26 PCI Mismatch Disclosed)',
      provenance: 'ILLUSTRATIVE',
      datasetVersion,
      validationStatus: 'unverified',
    },
    {
      indicatorId: 'IND-POP-TOTAL',
      label: `${row.district.name} Population`,
      baselineValue: row.district.populationLakhs,
      unit: 'Lakhs',
      referenceYear: '2011-Census-Scale',
      source: 'Census of India (2011 Scale)',
      provenance: 'ESTIMATED',
      datasetVersion,
      validationStatus: 'pending',
    },
    {
      indicatorId: 'IND-EMP-WPR-PCT',
      label: 'Workforce Participation Rate',
      baselineValue: row.district.workforceParticipationPct,
      unit: '% Population',
      referenceYear: '2011-Census / PLFS Scale',
      source: 'Census / PLFS Calibrated Estimate',
      provenance: 'ESTIMATED',
      datasetVersion,
      validationStatus: 'pending',
    },
    {
      indicatorId: 'IND-FISC-REVENUE-RATIO',
      label: 'District Fiscal Deficit & Revenue Actuals',
      baselineValue: null,
      unit: 'INR Crore',
      referenceYear: '2024-25',
      source: 'AP Finance Dept (State-Level Budget Only)',
      provenance: 'MISSING',
      datasetVersion,
      validationStatus: 'missing',
    },
  ];
}

export interface TwinScenarioRunResult {
  districtId: string;
  districtName: string;
  scenario: TwinScenarioDefinition;
  gddp2025Cr: number;
  gddp2034Cr: number;
  gddp2047Cr: number;
  pci2047Rs: number;
  sectoral2047: {
    agriGvaCr: number;
    industryGvaCr: number;
    servicesGvaCr: number;
    reconciledTotalCr: number;
  };
  impliedCapexCeiling2047Cr: number;
  isSimulationOnly: true;
  disclaimer: string;
}

export function runDeterministic2047Scenario(
  analytics: ComputedDistrictAnalytics[],
  districtId: string,
  scenario: TwinScenarioDefinition
): TwinScenarioRunResult {
  const resolved = resolveCanonicalDistrictId(districtId) ?? analytics[0].district.id;
  const row = analytics.find((a) => a.district.id === resolved) ?? analytics[0];

  const series = simulateDistrictDigitalTwin(row.district, {
    scenarioPreset:
      scenario.id === 'business_as_usual'
        ? 'baseline'
        : scenario.id === 'accelerated_development'
          ? 'optimistic'
          : scenario.id === 'fiscal_constraint'
            ? 'constrained'
            : 'custom',
    industrialBoostPct: scenario.industrialBoostPct,
    agriProductivityBoostPct: scenario.agriProductivityBoostPct,
    infraConnectivityBoost: scenario.infraConnectivityBoost,
    populationGrowthPct: scenario.populationGrowthPct,
  });

  const p2025 = series.find((p) => p.year === 2025) ?? series[0];
  const p2034 = series.find((p) => p.year === 2034) ?? series[series.length - 1];
  const p2047 = series.find((p) => p.year === 2047) ?? series[series.length - 1];

  // Reconcile sectoral GVA strictly to simulated 2047 GDDP using baseline structural shift
  const shiftAgri = Math.max(8, row.district.agricultureSharePct - scenario.industrialBoostPct * 2.2);
  const shiftInd = Math.min(50, row.district.industrySharePct + scenario.industrialBoostPct * 1.8);
  const shiftServ = Math.max(20, 100 - shiftAgri - shiftInd);
  const shareSum = shiftAgri + shiftInd + shiftServ;

  const agriGvaCr = Number(((p2047.simulatedGddpCr * shiftAgri) / shareSum).toFixed(2));
  const industryGvaCr = Number(((p2047.simulatedGddpCr * shiftInd) / shareSum).toFixed(2));
  const servicesGvaCr = Number((p2047.simulatedGddpCr - agriGvaCr - industryGvaCr).toFixed(2));

  return {
    districtId: row.district.id,
    districtName: row.district.name,
    scenario,
    gddp2025Cr: Number(p2025.simulatedGddpCr.toFixed(2)),
    gddp2034Cr: Number(p2034.simulatedGddpCr.toFixed(2)),
    gddp2047Cr: Number(p2047.simulatedGddpCr.toFixed(2)),
    pci2047Rs: Math.round(p2047.simulatedPciRs),
    sectoral2047: {
      agriGvaCr,
      industryGvaCr,
      servicesGvaCr,
      reconciledTotalCr: Number((agriGvaCr + industryGvaCr + servicesGvaCr).toFixed(2)),
    },
    impliedCapexCeiling2047Cr: Number(
      ((p2047.simulatedGddpCr * scenario.fiscalCapexConstraintPct) / 100).toFixed(2)
    ),
    isSimulationOnly: true,
    disclaimer:
      'Conditional scenario simulation only; does not represent an official government forecast of Andhra Pradesh in 2047.',
  };
}

export interface TwinMonteCarloResult {
  seed: number;
  iterations: number;
  p10Gddp2047Cr: number;
  p50Gddp2047Cr: number;
  p90Gddp2047Cr: number;
  p10Pci2047Rs: number;
  p50Pci2047Rs: number;
  p90Pci2047Rs: number;
  sensitivityRanking: Array<{ parameter: string; swingGddp2047Cr: number }>;
  uncertaintyDisclaimer: string;
}

function boxMullerNormal(rng: () => number): number {
  const u1 = Math.max(1e-9, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function run2047ScenarioMonteCarlo(
  analytics: ComputedDistrictAnalytics[],
  districtId: string,
  baseScenario: TwinScenarioDefinition,
  options: { seed?: number; iterations?: number } = {}
): TwinMonteCarloResult {
  const seed = options.seed ?? 2047;
  const iterations = Math.max(50, Math.min(1000, Math.round(options.iterations ?? 200)));
  const rng = createSeededRng(seed);

  const gddpSamples: number[] = [];
  const pciSamples: number[] = [];

  for (let i = 0; i < iterations; i++) {
    const indNoise = boxMullerNormal(rng) * 0.8;
    const agriNoise = boxMullerNormal(rng) * 0.6;
    const popNoise = boxMullerNormal(rng) * 0.15;

    const perturbed: TwinScenarioDefinition = {
      ...baseScenario,
      industrialBoostPct: Math.max(-3, Math.min(8, baseScenario.industrialBoostPct + indNoise)),
      agriProductivityBoostPct: Math.max(
        -3,
        Math.min(8, baseScenario.agriProductivityBoostPct + agriNoise)
      ),
      populationGrowthPct: Math.max(0.1, Math.min(2.5, baseScenario.populationGrowthPct + popNoise)),
    };
    const res = runDeterministic2047Scenario(analytics, districtId, perturbed);
    gddpSamples.push(res.gddp2047Cr);
    pciSamples.push(res.pci2047Rs);
  }

  gddpSamples.sort((a, b) => a - b);
  pciSamples.sort((a, b) => a - b);

  const pct = (arr: number[], p: number) => arr[Math.min(arr.length - 1, Math.floor(arr.length * p))];

  // OAT Sensitivity Ranking
  const indLow = runDeterministic2047Scenario(analytics, districtId, {
    ...baseScenario,
    industrialBoostPct: baseScenario.industrialBoostPct - 1.5,
  }).gddp2047Cr;
  const indHigh = runDeterministic2047Scenario(analytics, districtId, {
    ...baseScenario,
    industrialBoostPct: baseScenario.industrialBoostPct + 1.5,
  }).gddp2047Cr;

  const agriLow = runDeterministic2047Scenario(analytics, districtId, {
    ...baseScenario,
    agriProductivityBoostPct: baseScenario.agriProductivityBoostPct - 1.5,
  }).gddp2047Cr;
  const agriHigh = runDeterministic2047Scenario(analytics, districtId, {
    ...baseScenario,
    agriProductivityBoostPct: baseScenario.agriProductivityBoostPct + 1.5,
  }).gddp2047Cr;

  const infraLow = runDeterministic2047Scenario(analytics, districtId, {
    ...baseScenario,
    infraConnectivityBoost: Math.max(0, baseScenario.infraConnectivityBoost - 10),
  }).gddp2047Cr;
  const infraHigh = runDeterministic2047Scenario(analytics, districtId, {
    ...baseScenario,
    infraConnectivityBoost: Math.min(50, baseScenario.infraConnectivityBoost + 10),
  }).gddp2047Cr;

  const sensitivityRanking = [
    { parameter: 'Industrial Growth Boost (±1.5%)', swingGddp2047Cr: Number(Math.abs(indHigh - indLow).toFixed(1)) },
    { parameter: 'Agri Productivity Boost (±1.5%)', swingGddp2047Cr: Number(Math.abs(agriHigh - agriLow).toFixed(1)) },
    { parameter: 'Infra Connectivity Boost (±10 pts)', swingGddp2047Cr: Number(Math.abs(infraHigh - infraLow).toFixed(1)) },
  ].sort((a, b) => b.swingGddp2047Cr - a.swingGddp2047Cr);

  return {
    seed,
    iterations,
    p10Gddp2047Cr: pct(gddpSamples, 0.1),
    p50Gddp2047Cr: pct(gddpSamples, 0.5),
    p90Gddp2047Cr: pct(gddpSamples, 0.9),
    p10Pci2047Rs: pct(pciSamples, 0.1),
    p50Pci2047Rs: pct(pciSamples, 0.5),
    p90Pci2047Rs: pct(pciSamples, 0.9),
    sensitivityRanking,
    uncertaintyDisclaimer:
      'Scenario Monte Carlo P10/P50/P90 bands reflect assumed parameter perturbations, not calibrated empirical forecast intervals.',
  };
}
