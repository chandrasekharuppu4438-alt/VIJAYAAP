import type { ActiveModule, IndicatorClassification, RegionName } from '../types/economic';
import type { GisCertificationState } from './gisQualityTypes';
import type { HotspotType, LisaClusterType } from './spatialStatsTypes';

export interface WorkspaceGisDependency {
  workspaceId: ActiveModule;
  workspaceName: string;
  geographicDependencies: string[];
  existingIndicators: string[];
  districtIdentifierSupport: '26-district' | '13-predecessor-district' | 'statewide-and-26-district';
  provenance: IndicatorClassification;
  gisIntegrationPoints: string[];
  missingDataDependencies: string[];
}

export interface DistrictSpatialContext {
  districtId: string;
  districtName: string;
  code: string;
  region: RegionName;
  corridorTag: string;
  coordinates: { lat: number; lng: number };
  economicIndicators: {
    deiScore: number;
    gddpCurrentCr: number;
    nddpCurrentCr: number;
    perCapitaIncomeRs: number;
    agricultureSharePct: number;
    industrySharePct: number;
    servicesSharePct: number;
    livestock26DistrictValue: null;
    livestockAvailabilityNote: string;
  };
  spatialCluster: {
    lisaCluster: LisaClusterType | 'UNAVAILABLE';
    lisaLocalI: number | null;
    lisaBhPValue: number | null;
    giStarHotspot: HotspotType | 'UNAVAILABLE';
    giStarZScore: number | null;
    weightingMethod: string;
    exploratoryNote: string;
  };
  accessibility: {
    accessibilityIndex: number | null;
    scoreStatus: 'provisional' | 'unavailable';
    nearestHubName: string | null;
    nearestHubDistanceKm: number | null;
    methodLabel: string;
  };
  riskContext: {
    compositeRiskScore: number;
    rainfallVariabilityRisk: number;
    isModelEstimate: true;
    distinctionNote: string;
  };
  investmentContext: {
    industrySharePct: number;
    portRailAccessScore: number;
    causationDisclaimer: string;
  };
  digitalTwinContext: {
    isProjectionSimulation: true;
    baselineYear: string;
    horizonYears: number[];
    simulationDisclaimer: string;
  };
  qualityAndProvenance: {
    dataSource: string;
    classification: IndicatorClassification;
    layerQualityScore: number;
    certificationState: GisCertificationState;
    mandalGeometryAvailable: false;
  };
  methodology: string;
  limitations: string[];
}

export interface CrossWorkspaceDistrictComparison {
  districtA: DistrictSpatialContext;
  districtB: DistrictSpatialContext;
  deltas: {
    deiDelta: number;
    gddpDeltaCr: number;
    nddpDeltaCr: number;
    pciDeltaRs: number;
    agricultureDeltaPct: number;
    accessibilityDelta: number | null;
    riskDelta: number;
    livestockDelta: null;
  };
  missingDataNotes: string[];
}

export interface StatewideSpatialSummary {
  totalDistricts: number;
  meanDeiScore: number;
  meanAccessibilityIndex: number | null;
  meanCompositeRisk: number;
  lisaClusterCounts: Record<LisaClusterType, number>;
  giStarHotspotCount: number;
  giStarColdspotCount: number;
  gisPortfolioQualityScore: number;
  officiallyVerifiedLayersCount: number;
  provenanceDisclaimer: string;
}

export interface GeographicFilterCriteria {
  region?: RegionName | 'All';
  corridorTag?: string | 'All';
  searchQuery?: string;
}
