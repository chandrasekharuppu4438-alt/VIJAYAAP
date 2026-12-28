import { z } from 'zod';

export type DataValidationStatus =
  | 'VERIFIED_OFFICIAL'
  | 'VERIFIED_DERIVED'
  | 'STATE_BENCHMARK_ONLY'
  | 'HEURISTIC_DECISION_SUPPORT'
  | 'ILLUSTRATIVE_SCENARIO'
  | 'UNAVAILABLE_OFFICIAL_DATA';

export interface MetricProvenance {
  sourceId: string;
  sourceAuthority: string;
  datasetPath: string;
  sha256: string;
  unit: string;
  geographyLevel: string;
  reportingPeriod: string;
  validationStatus: DataValidationStatus;
  notes?: string;
}

export interface ProvenanceTaggedValue<T> {
  value: T | null;
  provenance: MetricProvenance;
}

export type PlatformModuleId =
  | 'executive_dashboard'
  | 'district_comparator'
  | 'gis_spatial_intelligence'
  | 'livestock_analytics'
  | 'fiscal_intelligence'
  | 'sectoral_economic_analytics'
  | 'investment_opportunity_analysis'
  | 'forecasting_engines'
  | 'vision_2047_digital_twin'
  | 'policy_simulation'
  | 'agentic_ai_research';

export interface IntegratedModuleBinding {
  moduleId: PlatformModuleId;
  moduleName: string;
  connectedDatasetIds: string[];
  verifiedRecordsBound: number;
  sha256Digests: Record<string, string>;
  dataReliabilityStatus: 'VERIFIED_DISTRICT' | 'VERIFIED_STATE_AND_13_DISTRICT' | 'MIXED_OFFICIAL_AND_PENDING';
  unavailableOfficialGaps: string[];
}

export interface District26Profile {
  districtId: string;
  districtName: string;
  lgdDistrictCode: number;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  developmentTier: string;
  // Verified Official Economics (FY 2023-24 DES)
  gddp2023_24Cr: ProvenanceTaggedValue<number>;
  perCapitaGdp2023_24Rs: ProvenanceTaggedValue<number>;
  stateSharePct: ProvenanceTaggedValue<number>;
  impliedPopulationLakhs: ProvenanceTaggedValue<number>;
  gddpRank: number;
  pciRank: number;
  pciGapVsStateAvgRs: number;
  pciGapVsStateAvgPct: number;
  pciRatioVsIndia: number;
  // Verified Geography & Administrative
  geoAreaSqKm: ProvenanceTaggedValue<number>;
  economicDensityCrPerSqKm: ProvenanceTaggedValue<number>;
  centroidLngLat: [number, number] | null;
  gazetteMandals2022: number;
  lgdActiveMandals: number;
  lgdVillagesCount: number;
  villagesPer100SqKm: number;
  census2001Code: string | null;
  census2011Code: string | null;
  predecessor13Districts: Array<{ oldDistrict13Name: string; oldDistrict13LgdCode: number }>;
  historicalSplitEvents: Array<{ year: number; parentDistrict: string; childDistrict: string }>;
  post2025EvolutionNote: string | null;
  // Agriculture, Industry & Services (State verified; District pending)
  sectoralAvailability: {
    stateVerified2024_25Fae: {
      agricultureSharePct: number;
      industrySharePct: number;
      servicesSharePct: number;
    };
    districtAgricultureGvaCr: ProvenanceTaggedValue<number>;
    districtIndustryGvaCr: ProvenanceTaggedValue<number>;
    districtServicesGvaCr: ProvenanceTaggedValue<number>;
  };
  // Livestock (Strict Anti-Fabrication)
  livestock: {
    district26Actual2019: ProvenanceTaggedValue<number>;
    splitComplexity: 'DIRECT_SUBSET_SINGLE_PARENT' | 'MULTI_PARENT_REORGANISATION';
    parent13EnvelopeTotalMax: number;
    parent13EnvelopeBySpecies: {
      cattleMax: number;
      buffaloMax: number;
      sheepMax: number;
      goatMax: number;
    };
    dominantParentLivestockProfile: string;
    methodologyNote: string;
  };
  // Fiscal (Strict Anti-Fabrication)
  fiscal: {
    districtAuditedRevenueCr: ProvenanceTaggedValue<number>;
    districtAuditedCapexCr: ProvenanceTaggedValue<number>;
    districtAuditedSchemeSpendCr: ProvenanceTaggedValue<number>;
    stateContextNote: string;
    identifiableStateProjectsNote: string;
  };
  // Infrastructure & Employment
  infrastructure: {
    mappedLgdVillages: number;
    economicDensityCrPerSqKm: number;
    roadDensityKmPer100SqKm: ProvenanceTaggedValue<number>;
    portThroughputMmt: ProvenanceTaggedValue<number>;
  };
  employmentAndSocial: {
    impliedPopulationLakhs: number;
    plfsLfprPct: ProvenanceTaggedValue<number>;
    udiseGerSecondaryPct: ProvenanceTaggedValue<number>;
    nfhs5ImrPer1000: ProvenanceTaggedValue<number>;
  };
  // Investment, Gaps, Risks & Conditional Scenarios
  developmentGaps: string[];
  economicRisks: string[];
  investmentOpportunities: string[];
  conditionalForecasts: {
    conservative2034RealCr: number;
    baseline2034RealCr: number;
    optimistic2034RealCr: number;
    conservative2047RealCr: number;
    baseline2047RealCr: number;
    optimistic2047RealCr: number;
    uncertaintyDisclosure: string;
  };
}

export type InvestmentSectorId =
  | 'agriculture_allied_dairy'
  | 'industrial_manufacturing'
  | 'services_it_digital'
  | 'ports_logistics_infra'
  | 'renewable_green_energy'
  | 'health_education_social'
  | 'rural_msme_enterprise';

export interface ScoringCriterionWeight {
  criterionId:
    | 'economic_growth_potential'
    | 'current_sector_contribution'
    | 'employment_potential'
    | 'infrastructure_readiness'
    | 'resource_availability'
    | 'market_access'
    | 'district_development_gaps'
    | 'capital_requirements'
    | 'risk_exposure'
    | 'data_reliability';
  label: string;
  weightPct: number;
  normalizationMethod: string;
  dataBasis: 'VERIFIED_OFFICIAL_INPUT' | 'STATE_BENCHMARK_PROXY' | 'HEURISTIC_STRUCTURAL_SCORE';
}

export interface CriterionScoreDetail {
  criterionId: ScoringCriterionWeight['criterionId'];
  label: string;
  rawBasis: string;
  normalizedScore: number; // 0-100
  weightPct: number;
  weightedContribution: number;
  dataBasis: ScoringCriterionWeight['dataBasis'];
}

export interface DistrictInvestmentScore {
  districtId: string;
  districtName: string;
  lgdDistrictCode: number;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  priorityRank: number;
  districtInvestmentPriorityIndex: number; // 0-100 heuristic decision-support index
  riskAdjustedScore: number;
  dataReliabilityScore: number;
  priorityBand: 'Tier 1: Immediate Anchor' | 'Tier 2: High Growth' | 'Tier 3: Targeted Transition' | 'Tier 4: Catch-Up Catalytic';
  topRecommendedSectors: string[];
  criterionBreakdown: CriterionScoreDetail[];
  explainabilitySummary: string;
  methodologyBadge: 'HEURISTIC_DECISION_SUPPORT_INDEX_NOT_OFFICIAL_GOVT_RANKING';
}

export interface SectorInvestmentScore {
  sectorId: InvestmentSectorId;
  sectorName: string;
  sectorOpportunityIndex: number;
  rank: number;
  stateBenchmarkMetric: string;
  capitalIntensityLabel: 'Low' | 'Moderate' | 'High' | 'Very High';
  employmentElasticityJobsPerCr: number;
  dataReliabilityScore: number;
  criterionBreakdown: CriterionScoreDetail[];
  explainabilitySummary: string;
}

export interface DistrictSectorMatrixCell {
  districtId: string;
  districtName: string;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  sectorId: InvestmentSectorId;
  sectorName: string;
  compositeScore: number;
  riskAdjustedScore: number;
  dataReliabilityScore: number;
  rationale: string;
}

export interface InvestmentCorridor {
  corridorId: string;
  corridorName: string;
  corridorType: string;
  districtIds: string[];
  districtNames: string[];
  combinedGddp2023_24Cr: number;
  stateGddpSharePct: number;
  combinedGeoAreaSqKm: number;
  corridorEconomicDensityCrPerSqKm: number;
  weightedPciRs: number;
  focusSectors: string[];
  verifiedSpatialBasis: string;
  pendingOfficialInputs: string[];
}

export const ScenarioConfigSchema = z.object({
  scenarioType: z.enum(['Conservative', 'Baseline', 'Optimistic']),
  districtId: z.string().min(1), // 'all-26' or canonical districtId
  sectorId: z.enum([
    'agriculture_allied_dairy',
    'industrial_manufacturing',
    'services_it_digital',
    'ports_logistics_infra',
    'renewable_green_energy',
    'health_education_social',
    'rural_msme_enterprise',
  ]),
  investmentAmountCr: z.number().min(100).max(500000),
  publicCapitalSharePct: z.number().min(0).max(100),
  privateCapitalSharePct: z.number().min(0).max(100),
  implementationPeriodYears: z.number().int().min(1).max(15),
  employmentJobsPerCr: z.number().min(1).max(250),
  productivityMultiplier: z.number().min(0.6).max(2.2),
  baseRealGrowthRatePct: z.number().min(2).max(15),
  policyIncentiveSubsidyPct: z.number().min(0).max(35),
});

export type ScenarioConfigInput = z.infer<typeof ScenarioConfigSchema>;

export interface ScenarioYearPoint {
  year: number;
  baselineOutputRealCr: number;
  scenarioOutputRealCr: number;
  incrementalOutputCr: number;
  lowBoundCr: number;
  highBoundCr: number;
  uncertaintyPct: number;
}

export interface ScenarioProjectionResult {
  config: ScenarioConfigInput;
  targetName: string;
  sectorName: string;
  base2023_24OutputCr: number;
  conditionalDisclaimer: string;
  projection2034: {
    projectedOutputRealCr: number;
    baselineWithoutInterventionCr: number;
    incrementalContributionCr: number;
    lowBoundCr: number;
    highBoundCr: number;
    uncertaintyPct: number;
  };
  projection2047: {
    projectedOutputRealCr: number;
    baselineWithoutInterventionCr: number;
    incrementalContributionCr: number;
    lowBoundCr: number;
    highBoundCr: number;
    uncertaintyPct: number;
  };
  indicativeEmploymentPotential: {
    directJobs: number;
    indirectJobsEstimate: number;
    totalIndicativeJobs: number;
    assumptionDisclosure: string;
  };
  capitalRequirements: {
    totalInvestmentCr: number;
    publicCapitalCr: number;
    privateCapitalCr: number;
    policyIncentiveOutlayCr: number;
    annualizedDeploymentCr: number;
    fiscalContextShareOf2024_25CapexPct: number;
  };
  sectoralGrowthAssumedPct: number;
  trajectorySeries: ScenarioYearPoint[];
  sensitivityAnalysis: Array<{
    caseLabel: string;
    growthDeltaPct: number;
    productivityDeltaPct: number;
    output2034Cr: number;
    output2047Cr: number;
    incremental2047Cr: number;
  }>;
  riskFactors: string[];
}

export type Ch7AiWorkflowFunction =
  | 'official_data_research'
  | 'data_quality_validation'
  | 'economic_analysis'
  | 'district_benchmarking'
  | 'investment_opportunity_discovery'
  | 'economic_scenario_analysis'
  | 'policy_executive_report';

export type AiTaskLifecycleStatus =
  | 'QUEUED'
  | 'EVIDENCE_RETRIEVED'
  | 'SYNTHESIZED'
  | 'CITATION_AUDITED'
  | 'AWAITING_HUMAN_APPROVAL'
  | 'APPROVED'
  | 'REJECTED';

export interface OrchestratedAiTask {
  taskId: string;
  createdAt: string;
  updatedAt: string;
  workflowFunction: Ch7AiWorkflowFunction;
  mappedCh6Workflow: string;
  query: string;
  districtId?: string;
  status: AiTaskLifecycleStatus;
  executionMode: 'LIVE_GEMINI_INTERACTIONS_API' | 'DETERMINISTIC_EVIDENCE_SYNTHESIS';
  modelUsed: string;
  structuredOutput: {
    verifiedFacts: string[];
    derivedCalculations: string[];
    explicitAssumptions: string[];
    interpretations: string[];
    recommendations: string[];
  };
  narrativeMarkdown: string;
  evidenceReferences: Array<{
    evidenceId: string;
    sourceId: string;
    datasetPath: string;
    sha256Prefix: string;
    reportingPeriod: string;
    geographyLevel: string;
    evidenceTier: string;
    sourceUrl: string;
  }>;
  disclosedDataGaps: string[];
  groundingAudit: {
    totalNumericClaimsChecked: number;
    groundedCount: number;
    ungroundedTokens: string[];
    antiFabricationPassed: boolean;
    fabricationViolations: string[];
  };
  humanApproval: {
    decision: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewerName: string | null;
    reviewerNote: string | null;
    decidedAt: string | null;
  };
}

export const CreateAiTaskSchema = z.object({
  workflowFunction: z.enum([
    'official_data_research',
    'data_quality_validation',
    'economic_analysis',
    'district_benchmarking',
    'investment_opportunity_discovery',
    'economic_scenario_analysis',
    'policy_executive_report',
  ]),
  query: z.string().min(4).max(1200),
  districtId: z.string().optional(),
  useLiveModel: z.boolean().optional(),
});

export const HumanApprovalDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reviewerName: z.string().min(2).max(120),
  reviewerNote: z.string().max(600).optional(),
});
