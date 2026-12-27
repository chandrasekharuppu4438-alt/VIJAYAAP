import type { ActiveModule, IndicatorClassification, RegionName } from '../../types/economic';

export type UnifiedProvenanceClassification =
  | 'OFFICIAL_VERIFIED'
  | 'OFFICIAL_UNVERIFIED'
  | 'ESTIMATED'
  | 'ILLUSTRATIVE'
  | 'MISSING';

export type AdministrativeUnitLevel = 'state' | 'district' | 'mandal' | 'historical_district_13';

export type ValidationState = 'validated' | 'pending' | 'unverified' | 'failed' | 'missing';

export type IndicatorCategory =
  | 'economic'
  | 'population'
  | 'employment'
  | 'agriculture'
  | 'livestock'
  | 'infrastructure'
  | 'investment'
  | 'government_expenditure'
  | 'fiscal_revenue'
  | 'gis'
  | 'forecast_scenario'
  | 'data_quality';

export type AggregationRule = 'sum' | 'weighted_mean' | 'simple_mean' | 'none_non_additive';

export interface CanonicalState {
  id: 'state-ap';
  code: 'AP';
  name: 'Andhra Pradesh';
  officialDistrictCount: 26;
  officialMandalCount: 679;
  baselineReportedMandalCount: number;
  sourceRef: string;
}

export interface CanonicalDistrict {
  id: string;
  code: string;
  name: string;
  stateId: 'state-ap';
  region: RegionName;
  predecessor13Name: string;
  baselineMandalsReported: number;
  provenance: UnifiedProvenanceClassification;
}

export interface CanonicalMandal {
  id: string;
  code?: string;
  name: string;
  districtId: string;
  provenance: UnifiedProvenanceClassification;
  sourceRef: string;
}

export interface CanonicalHistoricalDistrict {
  id: string;
  name: string;
  region: RegionName;
  areaSqKm: number;
  successorDistrictIds: string[];
  disaggregationSupported: false;
  provenance: UnifiedProvenanceClassification;
}

export interface CanonicalIndicatorDefinition {
  id: string;
  name: string;
  description: string;
  category: IndicatorCategory;
  unit: string;
  frequency: 'annual' | 'quinquennial' | 'static_snapshot' | 'scenario';
  applicableLevels: AdministrativeUnitLevel[];
  preferredSource: string;
  validationRequirements: string[];
  permittedAggregations: AggregationRule[];
  availabilityStatus: 'available' | 'partial' | 'missing';
  defaultProvenance: UnifiedProvenanceClassification;
  notes?: string;
}

export interface CanonicalObservation<T = number | string | null> {
  indicatorId: string;
  administrativeUnitId: string;
  administrativeLevel: AdministrativeUnitLevel;
  value: T;
  unit: string;
  referencePeriod: string;
  publicationDate: string | null;
  sourceName: string;
  sourceUrlOrReference: string;
  provenanceClassification: UnifiedProvenanceClassification;
  validationStatus: ValidationState;
  datasetVersion: string;
  ingestionTimestamp: string | null;
  isBackcastedOrSimulated?: boolean;
  notes?: string;
}

export interface WorkspaceDataMigrationEntry {
  workspaceId: ActiveModule;
  workspaceName: string;
  migrationStatus: 'migrated' | 'partially_migrated' | 'mapped_pending_migration';
  requiredIndicators: string[];
  administrativeLevels: AdministrativeUnitLevel[];
  dataDependencies: string[];
  knownGaps: string[];
  migrationPlan: string;
}

export function mapToUnifiedProvenance(
  classification: IndicatorClassification
): UnifiedProvenanceClassification {
  switch (classification) {
    case 'OFFICIAL_VERIFIED':
      return 'OFFICIAL_VERIFIED';
    case 'OFFICIAL_PENDING_VALIDATION':
      return 'OFFICIAL_UNVERIFIED';
    case 'DERIVED_FROM_OFFICIAL':
    case 'ESTIMATED':
      return 'ESTIMATED';
    case 'ILLUSTRATIVE':
      return 'ILLUSTRATIVE';
    case 'MISSING':
    default:
      return 'MISSING';
  }
}
