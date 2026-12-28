import { AP_POLICIES, INVESTMENT_SECTORS } from '../apSupplemental';
import type { ComputedDistrictAnalytics, FinancialProjectInput } from '../../types/economic';
import { computeFinancialFeasibility } from '../../utils/analytics';
import { evaluatePolicyIncentiveRoi } from '../../utils/policyIncentiveEngine';
import { AP_FLAGSHIP_DEAL_SLATE } from '../../utils/portfolioOptimizer';
import { defaultSpatialIntelligenceService } from '../../gis/spatialIntelligenceService';
import { resolveCanonicalDistrictId } from './administrativeStandard';
import type { UnifiedProvenanceClassification } from './canonicalTypes';
import { defaultUnifiedDataService } from './unifiedDataService';

export type OpportunityClassification =
  | 'officially_announced'
  | 'government_proposal'
  | 'user_assumption'
  | 'illustrative_opportunity';

export interface InvestmentOpportunityRecord {
  opportunityId: string;
  sector: string;
  districtId: string;
  districtName: string;
  projectDescription: string;
  estimatedCapexCr: number;
  fundingStructure: string;
  employmentPotential: number;
  implementationPeriodYears: number;
  infrastructureRequirements: string[];
  policyIncentives: string[];
  dataSource: string;
  provenance: UnifiedProvenanceClassification;
  opportunityClass: OpportunityClassification;
  riskClassification: 'Low' | 'Moderate' | 'Elevated';
  datasetVersion: string;
}

export interface SectoralIntelligenceRecord {
  sectorId: string;
  sectorName: string;
  infrastructureRequirements: string[];
  policyIncentives: string[];
  dataCoverage: 'available_proxy' | 'partial_baseline' | 'missing_district_totals';
  provenance: UnifiedProvenanceClassification;
  risks: string;
}

export const SECTORAL_INVESTMENT_INTELLIGENCE: SectoralIntelligenceRecord[] = [
  {
    sectorId: 'sec-agri',
    sectorName: 'Agriculture & Food Processing',
    infrastructureRequirements: ['Cold chains', 'Market yards (AMCs)', 'Irrigation'],
    policyIncentives: ['AP Food Processing Policy'],
    dataCoverage: 'partial_baseline',
    provenance: 'ILLUSTRATIVE',
    risks: 'Rainfall variability and post-harvest cold-chain gaps.',
  },
  {
    sectorId: 'sec-mfg',
    sectorName: 'Manufacturing',
    infrastructureRequirements: ['APIIC industrial parks', 'Dedicated power feeders', 'Port access'],
    policyIncentives: ['AP Industrial Development Policy 4.0'],
    dataCoverage: 'available_proxy',
    provenance: 'ESTIMATED',
    risks: 'Global demand cyclicality and land acquisition timelines.',
  },
  {
    sectorId: 'sec-elec',
    sectorName: 'Electronics',
    infrastructureRequirements: ['SEZ plug-and-play', 'Uninterrupted power', 'Airport cargo'],
    policyIncentives: ['AP Electronics & IT Policy'],
    dataCoverage: 'available_proxy',
    provenance: 'ESTIMATED',
    risks: 'Supply-chain import dependence.',
  },
  {
    sectorId: 'sec-it',
    sectorName: 'IT & Services',
    infrastructureRequirements: ['Grade-A office space', 'Fiber backbone', 'STEM talent'],
    policyIncentives: ['AP IT & GCC Policy'],
    dataCoverage: 'available_proxy',
    provenance: 'ESTIMATED',
    risks: 'Tier-1 metro talent competition.',
  },
  {
    sectorId: 'sec-re',
    sectorName: 'Renewable Energy',
    infrastructureRequirements: ['High-voltage transmission', 'Pumped-hydro storage', 'Grid substations'],
    policyIncentives: ['AP Integrated Clean Energy Policy 4.0'],
    dataCoverage: 'available_proxy',
    provenance: 'ESTIMATED',
    risks: 'Grid curtailment and tariff renegotiation risk.',
  },
  {
    sectorId: 'sec-log',
    sectorName: 'Logistics',
    infrastructureRequirements: ['NHAI corridors', 'Multi-modal logistics parks', 'Rail sidings'],
    policyIncentives: ['PM Gati Shakti / AP Logistics Policy'],
    dataCoverage: 'missing_district_totals',
    provenance: 'MISSING',
    risks: 'Road/rail network graph data missing for travel-time validation.',
  },
  {
    sectorId: 'sec-ports',
    sectorName: 'Ports & Maritime',
    infrastructureRequirements: ['Deep-water berths', 'Hinterland rail connectivity'],
    policyIncentives: ['AP Maritime Board Policy'],
    dataCoverage: 'partial_baseline',
    provenance: 'ESTIMATED',
    risks: 'Coastal cyclone exposure and dredging capex.',
  },
  {
    sectorId: 'sec-tourism',
    sectorName: 'Tourism',
    infrastructureRequirements: ['Hospitality zones', 'Airports', 'Heritage circuits'],
    policyIncentives: ['AP Tourism Policy'],
    dataCoverage: 'missing_district_totals',
    provenance: 'MISSING',
    risks: 'Seasonality and lack of district-level tourist expenditure survey.',
  },
  {
    sectorId: 'sec-health',
    sectorName: 'Healthcare',
    infrastructureRequirements: ['Tertiary hospitals', 'Medical device parks'],
    policyIncentives: ['MedTech Zone / Health Infra Incentives'],
    dataCoverage: 'partial_baseline',
    provenance: 'ESTIMATED',
    risks: 'Specialist clinical staffing shortages.',
  },
  {
    sectorId: 'sec-edu',
    sectorName: 'Education & Skills',
    infrastructureRequirements: ['Skill universities', 'Polytechnics', 'Digital labs'],
    policyIncentives: ['AP Skill Development Mission'],
    dataCoverage: 'partial_baseline',
    provenance: 'ESTIMATED',
    risks: 'Industry-curriculum mismatch.',
  },
  {
    sectorId: 'sec-infra',
    sectorName: 'Infrastructure',
    infrastructureRequirements: ['Highways', 'Water supply', 'Urban utilities'],
    policyIncentives: ['Viability Gap Funding / State Capex'],
    dataCoverage: 'missing_district_totals',
    provenance: 'MISSING',
    risks: 'District-level actual capex data unavailable.',
  },
  {
    sectorId: 'sec-emerging',
    sectorName: 'Emerging Industries (Green H2 / MedTech)',
    infrastructureRequirements: ['Port electrolyzer hubs', 'R&D clusters'],
    policyIncentives: ['AP Green Hydrogen & Clean Energy Incentives'],
    dataCoverage: 'available_proxy',
    provenance: 'ESTIMATED',
    risks: 'Technology cost curve and offtake uncertainty.',
  },
];

export function buildInvestmentOpportunityRegistry(
  analytics: ComputedDistrictAnalytics[]
): InvestmentOpportunityRecord[] {
  const datasetVersion = defaultUnifiedDataService.getDatasetVersionInfo().datasetVersion;
  return AP_FLAGSHIP_DEAL_SLATE.map((deal, idx) => {
    const district = analytics.find((a) => a.district.id === deal.districtId);
    const sector = INVESTMENT_SECTORS.find((s) => s.id === deal.sectorId);
    const capex = sector?.defaultProject.capexCr ?? 250;

    return {
      opportunityId: deal.dealId,
      sector: sector?.name ?? deal.sectorId,
      districtId: deal.districtId,
      districtName: district?.district.name ?? deal.districtId,
      projectDescription: `${deal.label} — illustrative analytical screening opportunity.`,
      estimatedCapexCr: capex,
      fundingStructure: `${Math.round((sector?.defaultProject.debtSharePct ?? 60))}% Debt / ${100 - Math.round((sector?.defaultProject.debtSharePct ?? 60))}% Equity (Assumed)`,
      employmentPotential: Math.round(capex * 2.4),
      implementationPeriodYears: sector?.defaultProject.projectLifeYears ?? 10,
      infrastructureRequirements: ['Power feeder', 'Industrial land', 'Straight-line hub access'],
      policyIncentives: AP_POLICIES.slice(0, 2).map((p) => p.title),
      dataSource: 'AP Flagship Deal Slate (Analytical Benchmark)',
      provenance: 'ILLUSTRATIVE',
      opportunityClass: 'illustrative_opportunity',
      riskClassification: idx % 2 === 0 ? 'Moderate' : 'Elevated',
      datasetVersion,
    };
  });
}

export interface DistrictSuitabilityReport {
  districtId: string;
  districtName: string;
  compositeSuitabilityScore: number;
  definitiveRankingEligible: false;
  formula: string;
  weights: Record<string, number>;
  dimensions: Record<string, number>;
  provenance: UnifiedProvenanceClassification;
  missingData: string[];
  limitations: string;
}

export function evaluateDistrictSuitability(
  districtId: string,
  analytics: ComputedDistrictAnalytics[]
): DistrictSuitabilityReport {
  const resolved = resolveCanonicalDistrictId(districtId) ?? analytics[0].district.id;
  const row = analytics.find((a) => a.district.id === resolved) ?? analytics[0];
  const spatial = defaultSpatialIntelligenceService.getDistrictSpatialContext(resolved, analytics);

  const weights = {
    infrastructure: 0.2,
    marketAccess: 0.15,
    workforce: 0.15,
    industrialEcosystem: 0.15,
    resourceAvailability: 0.1,
    logistics: 0.1,
    policyEligibility: 0.05,
    environmentalSafety: 0.1,
  };

  const dimensions = {
    infrastructure: row.dimScores.infrastructure,
    marketAccess: row.dimScores.marketAccess,
    workforce: Number(Math.min(100, row.district.workforceParticipationPct * 1.6).toFixed(1)),
    industrialEcosystem: row.dimScores.industrial,
    resourceAvailability: row.dimScores.agriculture,
    logistics: spatial.accessibility.accessibilityIndex ?? row.accessibilityScore,
    policyEligibility: 75, // Baseline policy coverage assumption
    environmentalSafety: Number((100 - row.district.rainfallVariabilityRisk).toFixed(1)),
  };

  const score = Number(
    (
      dimensions.infrastructure * weights.infrastructure +
      dimensions.marketAccess * weights.marketAccess +
      dimensions.workforce * weights.workforce +
      dimensions.industrialEcosystem * weights.industrialEcosystem +
      dimensions.resourceAvailability * weights.resourceAvailability +
      dimensions.logistics * weights.logistics +
      dimensions.policyEligibility * weights.policyEligibility +
      dimensions.environmentalSafety * weights.environmentalSafety
    ).toFixed(2)
  );

  return {
    districtId: row.district.id,
    districtName: row.district.name,
    compositeSuitabilityScore: score,
    definitiveRankingEligible: false,
    formula: 'Weighted sum across 8 normalized (0–100) screening dimensions',
    weights,
    dimensions,
    provenance: 'ESTIMATED',
    missingData: [
      'Road/rail network travel-time graph (MISSING)',
      'APIIC parcel-level industrial park availability (MISSING)',
    ],
    limitations:
      'Screening score uses illustrative/estimated baseline metrics; not a definitive ranking or investment approval.',
  };
}

export interface NominalVsRealFinancialComparison {
  nominalNpvCr: number;
  nominalIrrPct: number | null;
  realNpvCr: number;
  realDiscountRatePct: number;
  inflationAssumptionPct: number;
  downsideNpvCr: number;
  assumptionsDisclaimer: string;
}

export function computeNominalVsRealProjectMetrics(
  input: FinancialProjectInput,
  inflationPct = 4.5
): NominalVsRealFinancialComparison {
  const nominal = computeFinancialFeasibility(input);
  // Fisher equation: (1 + r_real) = (1 + r_nom) / (1 + inflation)
  const rNom = input.discountRatePct / 100;
  const inf = inflationPct / 100;
  const realDiscountRatePct = Number((((1 + rNom) / (1 + inf) - 1) * 100).toFixed(2));
  const real = computeFinancialFeasibility({
    ...input,
    discountRatePct: Math.max(0.5, realDiscountRatePct),
  });
  const downside = computeFinancialFeasibility({
    ...input,
    annualRevenueCr: input.annualRevenueCr * 0.85,
    annualOpexCr: input.annualOpexCr * 1.1,
  });

  return {
    nominalNpvCr: nominal.npvCr,
    nominalIrrPct: nominal.irrPct,
    realNpvCr: real.npvCr,
    realDiscountRatePct,
    inflationAssumptionPct: inflationPct,
    downsideNpvCr: downside.npvCr,
    assumptionsDisclaimer:
      'Assumption-driven scenario cash flows only; nominal and Fisher-adjusted real NPVs are not guaranteed returns.',
  };
}

export interface PolicyRoiGovernanceSummary {
  districtId: string;
  observedImpactNote: string;
  modelledScenarioNpvUpliftCr: number;
  modelledIrrUpliftBps: number;
  counterfactualAssumption: string;
  causationDisclaimer: string;
}

export function evaluatePolicyRoiWithCounterfactual(
  analytics: ComputedDistrictAnalytics[],
  districtId: string,
  sectorId: string
): PolicyRoiGovernanceSummary {
  const resolved = resolveCanonicalDistrictId(districtId) ?? analytics[0].district.id;
  const res = evaluatePolicyIncentiveRoi(analytics, {
    districtId: resolved,
    sectorId,
  });
  return {
    districtId: resolved,
    observedImpactNote:
      'Observed post-incentive empirical impact is UNAVAILABLE (no quasi-experimental DiD/RCT dataset ingested).',
    modelledScenarioNpvUpliftCr: res.npvUpliftCr,
    modelledIrrUpliftBps: res.irrUpliftBps,
    counterfactualAssumption:
      'Assumes project would proceed under baseline un-subsidized parameters (zero additionality leakage modeled).',
    causationDisclaimer:
      'Modelled incentive uplift is a scenario calculation only, not causal proof of policy additionality.',
  };
}
