export type Phase6ValueNature =
  | 'observed'
  | 'derived'
  | 'estimated'
  | 'forecast'
  | 'simulated'
  | 'missing';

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

export interface Phase6ForecastEvaluation {
  districtId: string;
  districtName: string;
  indicatorId: string;
  horizonYears: number;
  naiveRmse: number;
  ridgeRmse: number;
  ridgeMae: number;
  maseVsNaive: number;
  empiricalCoveragePct: number;
  promotedOverNaive: boolean;
  metadata: Phase6OutputMetadata;
}

export interface Phase6VersionedScenario {
  scenarioId: string;
  modelVersion: string;
  author: string;
  createdAtUtc: string;
  rationale: string;
  policyLever: string;
  horizonYears: number;
  baselineGddpCr: number;
  projectedGddpCr: number;
  deltaPct: number;
  isSensitive: boolean;
  sensitivityNote: string;
  metadata: Phase6OutputMetadata;
}

export interface Phase6GroundedResearchPacket {
  query: string;
  sanitizedQuery: string;
  retrievedFacts: Array<{
    recordId: string;
    fact: string;
    source: string;
    period: string;
    geography: string;
    version: string;
  }>;
  untrustedInputNotice: string;
  interpretationBoundary: string;
}

export interface Phase6EvaluationScorecard {
  phase: 'Phase 6';
  generatedAtUtc: string;
  workstreamsTotal: number;
  metrics: {
    sourceCoveragePct: number;
    freshnessTrackedSources: number;
    forecastBacktestModels: number;
    scenarioReproducibility: boolean;
    promptInjectionGuardActive: boolean;
    liveStagingOAuthVerified: boolean;
  };
  limitations: string[];
}
