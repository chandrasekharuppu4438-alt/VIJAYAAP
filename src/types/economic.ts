export type RegionName = 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';

export type DevelopmentClass = 'Class A' | 'Class B' | 'Class C' | 'Class D';

export interface DistrictTimePoint {
  year: number;
  gddpCurrentCr: number;
  gddpConstantCr: number;
  pciRs: number;
  agriGvaCr: number;
  industryGvaCr: number;
  servicesGvaCr: number;
}

export interface DistrictRecord {
  id: string;
  code: string;
  name: string;
  headquarters: string;
  region: RegionName;
  predecessor13: string;
  mandals: number;
  areaSqKm: number;
  populationLakhs: number;
  urbanisationPct: number;
  literacyPct: number;
  workforceParticipationPct: number;

  // Economic indicators (2024-25 analytical baseline, INR Crore / INR)
  gddpCurrentCr: number;
  gddpConstantCr: number;
  nddpCurrentCr: number;
  perCapitaIncomeRs: number;
  realGrowthPct: number;
  cagr5YrPct: number;

  // Sectoral GVA shares (%)
  agricultureSharePct: number;
  industrySharePct: number;
  servicesSharePct: number;

  // Domain indices (0-100 calibrated component metrics)
  cropProductivityScore: number;
  irrigationCoveragePct: number;
  livestockDensityIndex: number;
  manufacturingIndex: number;
  msmeDensityScore: number;
  roadDensityIndex: number;
  portRailAccessScore: number;
  powerWaterReadiness: number;
  healthcareEducationIndex: number;
  rainfallVariabilityRisk: number; // higher = more risk
  dataQualityScore: number;

  // Spatial representation for custom AP Choropleth SVG (viewBox 0 0 800 780)
  svgPath: string;
  centroid: [number, number];
  labelOffset?: [number, number];
  neighbors: string[];
  corridorTag: string;

  // Historical series (2019-2025)
  history: DistrictTimePoint[];
}

export interface DeiWeights {
  economic: number;
  agriculture: number;
  industrial: number;
  humanDev: number;
  infrastructure: number;
  marketAccess: number;
}

export interface ComputedDistrictAnalytics {
  district: DistrictRecord;
  deiScore: number; // 0-100
  rank: number;
  devClass: DevelopmentClass;
  dimScores: {
    economic: number;
    agriculture: number;
    industrial: number;
    humanDev: number;
    infrastructure: number;
    marketAccess: number;
  };
  hhi: number;
  diversificationScore: number; // 0-100
  accessibilityScore: number; // 0-100
  compositeRiskScore: number; // 0-100
  riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
  clusterId: number;
  clusterLabel: string;
  pcaCoords: [number, number];
  shapContributions: Array<{
    feature: string;
    value: number;
    impact: number;
  }>;
  zScoreGrowth: number;
  isAnomaly: boolean;
  anomalyReason?: string;
}

export interface InfrastructureNode {
  id: string;
  name: string;
  type: 'Port' | 'Airport' | 'Industrial Corridor' | 'SEZ / Park';
  districtId: string;
  coords: [number, number];
  capacityNote: string;
}

export interface HistoricalLivestockRecord {
  oldDistrictId: string;
  oldDistrictName: string;
  region: RegionName;
  areaSqKm: number;
  cattle2007: number;
  buffalo2007: number;
  cattle2019: number;
  buffalo2019: number;
  successorDistricts: string[];
}

export interface CrosswalkRecord {
  mappingId: string;
  oldDistrictName: string;
  successorDistricts: string[];
  mandalsTransferred: string;
  allocationMethod: 'Exact Mapping' | 'Mandal-Based Split' | 'Multi-District Reorganisation' | 'Non-Disaggregated Historical';
  effectiveDate: string;
  verificationStatus: 'Verified Official' | 'Crosswalk Active' | 'Pending Gazette Verification';
}

export interface InvestmentSector {
  id: string;
  name: string;
  primaryCategory: 'Primary' | 'Secondary' | 'Tertiary';
  keyIndicators: string[];
  weights: {
    economic: number;
    agriculture: number;
    industrial: number;
    infrastructure: number;
    marketAccess: number;
    humanDev: number;
  };
  defaultProject: FinancialProjectInput;
}

export interface FinancialProjectInput {
  projectName: string;
  sectorId: string;
  districtId: string;
  capexCr: number;
  annualRevenueCr: number;
  annualOpexCr: number;
  discountRatePct: number;
  projectLifeYears: number;
  debtSharePct: number;
  interestRatePct: number;
  capacityUtilisationPct: number;
  revenueGrowthPct: number;
}

export interface CashFlowRow {
  year: number;
  revenueCr: number;
  opexCr: number;
  ebitdaCr: number;
  debtServiceCr: number;
  netCashFlowCr: number;
  discountedCfCr: number;
  cumulativeCfCr: number;
}

export interface FinancialResult {
  npvCr: number;
  irrPct: number | null;
  simplePaybackYears: number | null;
  discountedPaybackYears: number | null;
  operatingMarginPct: number;
  avgDscr: number;
  roiPct: number;
  cashFlows: CashFlowRow[];
}

export interface MonteCarloConfig {
  iterations: number;
  capexStdPct: number;
  revenueStdPct: number;
  opexStdPct: number;
  discountRateRangePct: number;
  seed: number;
}

export interface MonteCarloResult {
  meanNpvCr: number;
  medianNpvCr: number;
  p10NpvCr: number;
  p90NpvCr: number;
  probPositivePct: number;
  minNpvCr: number;
  maxNpvCr: number;
  histogram: Array<{ binLabel: string; count: number; isPositive: boolean }>;
  tornado: Array<{ factor: string; lowImpactCr: number; highImpactCr: number }>;
}

export interface PolicyDocument {
  id: string;
  title: string;
  authority: string;
  category:
    | 'Industrial Development'
    | 'Agriculture & Food Processing'
    | 'Renewable Energy'
    | 'Maritime & Logistics'
    | 'IT & Electronics'
    | 'Tourism & Services'
    | 'MSME & Skills';
  validityPeriod: string;
  status: 'Active' | 'Updated 2024–25';
  summary: string;
  incentives: string[];
  eligibility: string;
  targetSectors: string[];
  targetRegions: RegionName[];
  sourceReference: string;
}

export type IndicatorClassification =
  | 'OFFICIAL_VERIFIED'
  | 'OFFICIAL_PENDING_VALIDATION'
  | 'DERIVED_FROM_OFFICIAL'
  | 'ESTIMATED'
  | 'ILLUSTRATIVE'
  | 'MISSING';

export interface DataSourceEntry {
  id: string;
  name: string;
  publisher: string;
  referenceYear: string;
  geography: string;
  format: string;
  status:
    | 'PUBLISHED'
    | 'VALIDATED'
    | 'CLEANED'
    | 'ACQUIRED'
    | 'DISCOVERED'
    | 'ILLUSTRATIVE_BASELINE'
    | 'PENDING_INGESTION';
  intendedUse: string;
  qualityScore: number;
  classification?: IndicatorClassification;
  sourceUrl?: string;
  frequency?: string;
  accessMethod?: string;
  units?: string;
  limitations?: string;
  sha256?: string;
  importedAtUtc?: string;
}

export interface DaxMeasureSpec {
  id: string;
  name: string;
  category: 'Economic KPI' | 'Time Intelligence' | 'Ranking' | 'Composite Index';
  formula: string;
  description: string;
  tablesUsed: string[];
}

export interface ResearchToolTrace {
  callId: string;
  name: string;
  status: 'running' | 'done';
  summary?: string;
}

export interface ResearchSourceExcerpt {
  chunkId: string;
  sourceId: string;
  sourceType: string;
  title: string;
  excerpt: string;
  reference: string;
  hybridScore: number;
  bm25Score: number;
  semanticScore: number;
}

export interface ResearchVerificationSummary {
  verifiedCitations: string[];
  invalidPolicyMentions: string[];
  groundedNumbersCount: number;
  totalNumericMentions: number;
  ungroundedNumbers?: string[];
  groundingStatus: 'verified' | 'caution';
}

export interface ResearchMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  contextLabel?: string;
  citations?: string[];
  sources?: ResearchSourceExcerpt[];
  toolTraces?: ResearchToolTrace[];
  verification?: ResearchVerificationSummary;
  isStreaming?: boolean;
  isError?: boolean;
}

export type ActiveModule =
  | 'executive'
  | 'compare'
  | 'gis'
  | 'livestock'
  | 'digital-twin'
  | 'investment'
  | 'capital-optimizer'
  | 'stress-lab'
  | 'ml-risk'
  | 'policy-ai'
  | 'policy-roi'
  | 'bi-exports';
