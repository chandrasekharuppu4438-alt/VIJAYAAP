export type Phase6ValueNature =
  | 'observed'
  | 'derived'
  | 'estimated'
  | 'forecast'
  | 'simulated'
  | 'missing';

export type Phase6CheckStatus = 'PASS' | 'FAIL' | 'BLOCKED' | 'NOT TESTED' | 'NOT AVAILABLE';

export interface Phase6OutputMetadata {
  metric: string;
  source: string;
  observationPeriod: string;
  geography: string;
  unit: string;
  valueNature: Phase6ValueNature;
  limitations: string[];
}

export interface Phase6CommandCenterSummary {
  generatedAtUtc: string;
  datasetVersion: string;
  districtsCovered: number;
  sourceCount: number;
  availableDomains: Array<{
    domain: string;
    steward: string;
    coverageStatus: 'available' | 'partial' | 'missing';
    metadata: Phase6OutputMetadata;
  }>;
  riskAlerts: Array<{
    id: string;
    signalType: 'observed' | 'anomaly' | 'forecast' | 'hypothetical';
    districtId: string;
    severity: 'low' | 'medium' | 'high';
    summary: string;
    thresholdDescription: string;
  }>;
}

export interface Phase6ForecastHoldoutPoint {
  year: number;
  actual: number;
  predicted: number;
  lower: number;
  upper: number;
  insideInterval: boolean;
}

export interface Phase6ForecastEvaluation {
  districtId: string;
  districtName: string;
  indicatorId: string;
  horizonYears: number;
  foldsCount: number;
  calibrationSampleCount: number;
  holdoutCount: number;
  confidenceLevelPct: number;
  intervalCalibrationMethod:
    | 'rolling_origin_oos_conformal'
    | 'training_residual_uncalibrated'
    | 'unavailable';
  confidenceGuaranteeNote: string;
  coverageStatus: 'computed' | 'unavailable';
  unavailableReason: string | null;
  naiveRmse: number | null;
  ridgeRmse: number | null;
  ridgeMae: number | null;
  maseVsNaive: number | null;
  empiricalCoveragePct: number | null;
  meanIntervalWidth: number | null;
  promotedOverNaive: boolean;
  methodology: string;
  holdoutSeries: Phase6ForecastHoldoutPoint[];
  metadata: Phase6OutputMetadata;
}

export interface Phase6VersionedScenario {
  scenarioId: string;
  scenarioHash: string;
  scenarioClassification: 'Scenario Projection (Not a Causal Forecast)';
  modelVersion: string;
  author: string;
  createdAtUtc: string;
  rationale: string;
  policyLever: string;
  horizonYears: number;
  baselineGrowthPct: number;
  baselineGrowthSource: 'district_cagr_5yr' | 'illustrative_fallback';
  leverElasticity: number;
  elasticitySource: 'default_illustrative_assumption' | 'user_configured_illustrative';
  assumptionsStatus: 'illustrative_uncalibrated';
  baselineGddpCr: number;
  projectedGddpCr: number;
  deltaPct: number;
  isSensitive: boolean;
  sensitivityNote: string;
  metadata: Phase6OutputMetadata;
}

export interface Phase6SynthesisPayload {
  verifiedFacts: string[];
  derivedCalculations: string[];
  interpretations: string[];
  recommendations: string[];
  missingInformation: string[];
}

export interface Phase6GroundedResearchPacket {
  query: string;
  sanitizedQuery: string;
  evidenceStatus: 'grounded' | 'no_evidence';
  aiStatus: 'gemini_synthesized' | 'evidence_only_fallback' | 'no_evidence';
  citationValidationStatus: 'verified' | 'filtered_unsupported' | 'not_applicable';
  rejectedCitationCount: number;
  retrievedFacts: Array<{
    recordId: string;
    fact: string;
    source: string;
    period: string;
    geography: string;
    version: string;
  }>;
  synthesis: Phase6SynthesisPayload | null;
  missingDataWarning: string | null;
  untrustedInputNotice: string;
  interpretationBoundary: string;
}

export interface Phase6EvaluationScorecard {
  phase: 'Phase 6';
  verifiedAtUtc: string;
  workstreamsTotal: number;
  checks: {
    sourceCoveragePct: number;
    freshnessTrackedSources: number;
    modelRegistryCount: number;
    experimentalModelsCount: number;
    forecastEvaluationStatus: Phase6CheckStatus;
    forecastHoldoutCount: number;
    forecastEmpiricalCoveragePct: number | null;
    scenarioReproducibilityStatus: Phase6CheckStatus;
    promptInjectionGuardStatus: Phase6CheckStatus;
    geminiIntegrationStatus: Phase6CheckStatus;
    liveStagingOAuthStatus: Phase6CheckStatus;
  };
  evidenceReferences: string[];
  limitations: string[];
}

export interface Phase6DomainIntelligence {
  districtId: string;
  districtName: string;
  region: string;
  predecessor13: string;
  domains: Array<{
    workstreamId: '6C' | '6D' | '6E' | '6F' | '6G' | '6H' | '6I';
    title: string;
    availability: 'available' | 'partial' | 'missing';
    metrics: Array<{ label: string; value: string; nature: Phase6ValueNature }>;
    disclosure: string;
  }>;
}
