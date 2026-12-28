import { z } from 'zod';

export type DataLayer = 'raw' | 'cleaned' | 'derived' | 'model-ready';

export type AcquisitionStatus =
  | 'ACQUIRED_AND_VERIFIED'
  | 'ACQUIRED_WITH_ANOMALIES'
  | 'PARTIAL_COVERAGE'
  | 'CREDENTIAL_GATED_UNAVAILABLE'
  | 'UNAVAILABLE_AT_DISTRICT_LEVEL';

export type EvidenceTier =
  | 'VERIFIED_OFFICIAL_DISTRICT'
  | 'VERIFIED_OFFICIAL_STATE'
  | 'VERIFIED_OFFICIAL_13_DISTRICT'
  | 'VERIFIED_LGD_ADMINISTRATIVE'
  | 'UNAVAILABLE_OFFICIAL_DATA';

export type SectoralDomainCode =
  | 'gddp_income'
  | 'agriculture'
  | 'industry'
  | 'services'
  | 'employment'
  | 'education'
  | 'infrastructure'
  | 'investment'
  | 'health_social'
  | 'rural_economy';

export const OfficialSourceSchema = z.object({
  sourceId: z.string(),
  domain: z.enum([
    'GIS_BOUNDARIES',
    'LGD_DIRECTORY',
    'HISTORICAL_ADMIN',
    'LIVESTOCK_CENSUS',
    'STATE_FISCAL',
    'DISTRICT_ECONOMIC',
    'SECTORAL_STATS',
  ]),
  title: z.string(),
  publisher: z.string(),
  primaryOfficialUrl: z.string().url(),
  acquisitionUrl: z.string().url().nullable(),
  acquisitionStatus: z.enum([
    'ACQUIRED_AND_VERIFIED',
    'ACQUIRED_WITH_ANOMALIES',
    'PARTIAL_COVERAGE',
    'CREDENTIAL_GATED_UNAVAILABLE',
    'UNAVAILABLE_AT_DISTRICT_LEVEL',
  ]),
  rawFilePath: z.string().nullable(),
  reportingPeriod: z.string(),
  publicationDate: z.string(),
  geographyLevel: z.string(),
  unit: z.string(),
  format: z.string(),
  licenseOrAccessNote: z.string(),
  limitations: z.array(z.string()),
});

export type OfficialSourceRecord = z.infer<typeof OfficialSourceSchema>;

export interface GeoPolygonMetrics {
  districtId: string;
  districtName: string;
  lgdDistrictCode: number | null;
  sourceFeatureCount: number;
  geometryType: 'Polygon' | 'MultiPolygon';
  vertexCount: number;
  computedAreaSqKm: number;
  reportedAreaSqKm: number | null;
  centroidLngLat: [number, number];
  bbox: [number, number, number, number];
  ringClosed: boolean;
  coordsInApBounds: boolean;
  validMinimumVertices: boolean;
}

export interface GeoValidationReport {
  datasetName: string;
  rawFilePath: string;
  sha256: string;
  crsStatus: 'RFC7946_WGS84_EPSG4326' | 'EXPLICIT_EPSG4326' | 'INVALID_CRS';
  rawFeatureCount: number;
  dissolvedDistrictCount: number;
  expectedDistrictCount: number;
  coverageComplete: boolean;
  allRingsClosed: boolean;
  allCoordsWithinApBounds: boolean;
  allMinimumVerticesValid: boolean;
  zeroAreaFeatures: number;
  totalVertices: number;
  totalComputedAreaSqKm: number;
  boundingBox: [number, number, number, number];
  topologyNotes: string[];
  districts: GeoPolygonMetrics[];
}

export interface CanonicalDistrict26 {
  districtId: string;
  canonicalName: string;
  lgdDistrictCode: number;
  apStateCode: number;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  predecessor13Names: string[];
  predecessor13LgdCodes: number[];
  census2001Code: string | null;
  census2011Code: string | null;
  gazetteMandals2022: number;
  lgdMatchedMandals: number;
  lgdVillagesCount: number;
  geoAreaSqKm: number | null;
  centroidLngLat: [number, number] | null;
  post2025Note: string | null;
}

export interface MandalCrosswalkRecord {
  mandalLgdCode: number;
  mandalName: string;
  oldDistrict13LgdCode: number | null;
  oldDistrict13Name: string | null;
  newDistrict26LgdCode: number | null;
  newDistrict26Name: string | null;
  post2025DistrictLgdCode: number | null;
  post2025DistrictName: string | null;
  hasHistoricalPolygon: boolean;
  polygonAreaSqKm: number | null;
  villageCount: number;
  matchMethod: 'EXACT_LGD_CODE' | 'NORMALIZED_NAME' | 'UNMATCHED_NEW_OR_URBAN';
}

export interface DistrictCrosswalkSummary {
  oldDistrict13LgdCode: number;
  oldDistrict13Name: string;
  pre2022LgdMandalCount: number;
  matchedTo26Count: number;
  unmatchedCount: number;
  splitCardinality: '1:1' | '1:2' | '1:3' | '1:4' | 'MANY:MANY';
  successorDistribution: Array<{
    newDistrict26Name: string;
    newDistrict26LgdCode: number;
    mandalsMapped: number;
    mandalSharePct: number;
  }>;
  safeForProportionalDisaggregation: false;
  crosswalkRationale: string;
}

export interface HistoricalSplitEvent {
  stateLabel: string;
  decade: string;
  year: number;
  parentDistrict: string;
  childDistrict: string;
}

export const Livestock13District2019Schema = z.object({
  oldDistrict13LgdCode: z.number().int(),
  oldDistrict13Name: z.string(),
  region: z.enum(['North Andhra', 'Coastal Andhra', 'Rayalaseema']),
  censusYear: z.literal(2019),
  censusEdition: z.literal('20th Livestock Census'),
  cattle: z.number().int().nonnegative(),
  buffalo: z.number().int().nonnegative(),
  sheep: z.number().int().nonnegative(),
  goat: z.number().int().nonnegative(),
  totalMajorLivestock: z.number().int().nonnegative(),
  successor26Districts: z.array(z.string()),
  evidenceTier: z.literal('VERIFIED_OFFICIAL_13_DISTRICT'),
});

export type Livestock13District2019 = z.infer<typeof Livestock13District2019Schema>;

export interface LivestockStateSeriesRow {
  censusEdition: '18th Livestock Census' | '19th Livestock Census' | '20th Livestock Census';
  censusYear: 2007 | 2012 | 2019;
  geographyScope: 'Andhra Pradesh (Post-Bifurcation 13-District Comparable State Total)';
  cattleMillions: number;
  buffaloMillions: number;
  sheepMillions: number;
  goatMillions: number;
  exactCattle: number | null;
  exactBuffalo: number | null;
  exactSheep: number | null;
  exactGoat: number | null;
  sourceReference: string;
}

export interface Livestock26DistrictHarmonizationRow {
  district26Id: string;
  district26Name: string;
  lgdDistrictCode: number;
  parent13Districts: string[];
  splitComplexity: 'DIRECT_SUBSET_SINGLE_PARENT' | 'MULTI_PARENT_REORGANISATION';
  cattle2019Actual: null;
  buffalo2019Actual: null;
  sheep2019Actual: null;
  goat2019Actual: null;
  harmonizationStatus: 'UNAVAILABLE_PENDING_MANDAL_MICRODATA';
  parent13EnvelopeCattleMax: number;
  parent13EnvelopeBuffaloMax: number;
  parent13EnvelopeSheepMax: number;
  parent13EnvelopeGoatMax: number;
  proportionalAllocationProhibited: true;
  methodologyNote: string;
}

export interface StateFiscalYearSummary {
  fiscalYear: '2022-23' | '2023-24' | '2024-25' | '2025-26';
  estimateStage: 'Actuals' | 'Revised Estimates' | 'Budget Estimates';
  gsdpCurrentLakhCr: number | null;
  totalExpenditureCr: number | null;
  debtRepaymentCr: number | null;
  netExpenditureCr: number | null;
  revenueExpenditureCr: number | null;
  capitalOutlayCr: number | null;
  loansAndAdvancesCr: number | null;
  totalReceiptsCr: number | null;
  borrowingsCr: number | null;
  netReceiptsCr: number | null;
  revenueReceiptsCr: number | null;
  fiscalDeficitCr: number | null;
  fiscalDeficitPctGsdp: number | null;
  revenueDeficitCr: number | null;
  revenueDeficitPctGsdp: number | null;
  primaryDeficitCr: number | null;
  pensionCr: number | null;
  interestPaymentCr: number | null;
  salariesCr: number | null;
  sourceFile: string;
  evidenceTier: 'VERIFIED_OFFICIAL_STATE';
}

export interface StateRevenueHeadRow {
  head: string;
  category: 'REVENUE_SUMMARY' | 'OWN_TAX_COMPONENT';
  actuals2022_23Cr: number;
  be2023_24Cr: number;
  re2023_24Cr: number;
  be2024_25Cr: number;
  sourceFile: string;
}

export interface StateSectoralExpenditureRow {
  sector: string;
  actuals2022_23Cr: number;
  be2023_24Cr: number;
  re2023_24Cr: number;
  be2024_25Cr: number;
  pctChangeReToBe: number | null;
  keySchemeProvisions: string;
  sourceFile: string;
}

export interface DistrictFiscalAvailabilityRow {
  district26Id: string;
  district26Name: string;
  lgdDistrictCode: number;
  auditedDistrictRevenueCr: null;
  auditedDistrictCapexCr: null;
  auditedDistrictSchemeSpendCr: null;
  status: 'UNAVAILABLE_AT_DISTRICT_LEVEL';
  identifiableStateProjectsNote: string;
}

export const DistrictGddp2023_24Schema = z.object({
  district26Id: z.string(),
  district26Name: z.string(),
  lgdDistrictCode: z.number().int(),
  region: z.enum(['North Andhra', 'Coastal Andhra', 'Rayalaseema']),
  fiscalYear: z.literal('2023-24'),
  nominalGddpCr: z.number().positive(),
  perCapitaGdpRs: z.number().positive(),
  stateSharePct: z.number().positive(),
  impliedPopulationLakhs: z.number().positive(),
  geoAreaSqKm: z.number().positive().nullable(),
  economicDensityCrPerSqKm: z.number().positive().nullable(),
  sourceName: z.string(),
  evidenceTier: z.literal('VERIFIED_OFFICIAL_DISTRICT'),
  sourceAnomalyNotes: z.array(z.string()),
});

export type DistrictGddp2023_24 = z.infer<typeof DistrictGddp2023_24Schema>;

export interface SectoralDomainCoverageRecord {
  domainCode: SectoralDomainCode;
  domainName: string;
  officialAuthority: string;
  stateLevelStatus: 'VERIFIED_OFFICIAL' | 'PARTIAL_VERIFIED' | 'PENDING_INGESTION';
  district26Status: 'VERIFIED_OFFICIAL' | 'PARTIAL_VERIFIED' | 'UNAVAILABLE_PENDING_OFFICIAL_UPLOAD';
  reportingPeriod: string;
  units: string;
  ingestedRecordCount: number;
  availableStateMetrics: Record<string, number | string>;
  missingDistrictIndicators: string[];
  ingestionSchemaFields: string[];
}

export interface DatasetQualityScorecard {
  datasetId: string;
  datasetName: string;
  layer: DataLayer;
  filePath: string;
  sha256: string;
  rowCount: number;
  duplicateRowCount: number;
  nullFieldCount: number;
  totalFieldCount: number;
  completenessPct: number;
  schemaValid: boolean;
  schemaErrors: string[];
  anomaliesDetected: string[];
  completenessScore: number;
  validityScore: number;
  uniquenessScore: number;
  consistencyScore: number;
  provenanceScore: number;
  compositeQualityScore: number;
  grade: 'A' | 'B' | 'C' | 'D';
}

export interface SnapshotManifest {
  snapshotVersion: string;
  generatedAt: string;
  platformVersion: string;
  frozenReleasePreserved: true;
  datasets: Array<{
    datasetId: string;
    layer: DataLayer;
    relativePath: string;
    bytes: number;
    sha256: string;
    recordCount: number;
    evidenceTier: EvidenceTier;
  }>;
  overallQualityScore: number;
  totalOfficialRecordsIngested: number;
  externalDataGapsCount: number;
}
