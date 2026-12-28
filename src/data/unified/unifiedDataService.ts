import { AP_DISTRICTS } from '../apDistricts';
import { HISTORICAL_LIVESTOCK_13 } from '../apSupplemental';
import { computeDataQualityScorecard } from '../../ingestion/dataQualityEngine';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../../utils/analytics';
import { resolveCanonicalDistrictId } from './administrativeStandard';
import type {
  AdministrativeUnitLevel,
  CanonicalObservation,
  UnifiedProvenanceClassification,
  WorkspaceDataMigrationEntry,
} from './canonicalTypes';
import {
  assertPeriodsCompatible,
  assertUnitsCompatible,
  CANONICAL_INDICATOR_REGISTRY,
  getCanonicalIndicator,
} from './indicatorRegistry';
import {
  assertNoOfficialPromotionWithoutVerification,
  filterObservationsByProvenance,
  preserveMissingValue,
} from './provenanceFramework';

export const WORKSPACE_DATA_MIGRATION_MATRIX: WorkspaceDataMigrationEntry[] = [
  {
    workspaceId: 'executive',
    workspaceName: 'Executive Power BI',
    migrationStatus: 'partially_migrated',
    requiredIndicators: ['IND-ECON-GDDP-CUR', 'IND-ECON-NDDP-CUR', 'IND-ECON-PCI', 'IND-ECON-DEI'],
    administrativeLevels: ['state', 'district'],
    dataDependencies: ['apDistricts.ts', 'useDataQualityScorecard', 'useDistrictSpatialContext'],
    knownGaps: ['Local computeDataQualityScorecard() call in ExecutiveDashboard.tsx'],
    migrationPlan: 'Consume UnifiedDataService.getDistrictEconomicSnapshot and shared scorecard prop.',
  },
  {
    workspaceId: 'compare',
    workspaceName: 'District Comparator',
    migrationStatus: 'partially_migrated',
    requiredIndicators: ['IND-ECON-GDDP-CUR', 'IND-ECON-PCI', 'IND-ECON-DEI', 'IND-LIVE-26-DISAGG'],
    administrativeLevels: ['district'],
    dataDependencies: ['apDistricts.ts', 'useDistrictSpatialContext'],
    knownGaps: ['Local findNearestHub helper duplicates AccessibilityEngine'],
    migrationPlan: 'Replace local hub proximity with UnifiedDataService + SpatialIntelligenceService.',
  },
  {
    workspaceId: 'gis',
    workspaceName: 'GIS & Spatial Map',
    migrationStatus: 'migrated',
    requiredIndicators: ['IND-ECON-DEI', 'IND-INFRA-ACCESSIBILITY', 'IND-GIS-BOUNDARY-QUALITY'],
    administrativeLevels: ['state', 'district', 'mandal'],
    dataDependencies: ['src/gis/*', 'gisApi.ts'],
    knownGaps: ['Official SoI 26-district polygons & 679 mandal polygons MISSING'],
    migrationPlan: 'Migrated to Phase 3 GIS engines and quality scorecard.',
  },
  {
    workspaceId: 'livestock',
    workspaceName: 'Livestock & Crosswalk',
    migrationStatus: 'partially_migrated',
    requiredIndicators: ['IND-LIVE-CATTLE-13', 'IND-LIVE-BUFFALO-13', 'IND-LIVE-26-DISAGG'],
    administrativeLevels: ['historical_district_13', 'district'],
    dataDependencies: ['HISTORICAL_LIVESTOCK_13', 'DISTRICT_CROSSWALK'],
    knownGaps: ['14.07M vs 10.82M 2019 state total divergence'],
    migrationPlan: 'Preserve 13-district boundary and query via UnifiedDataService.getLivestock13Observations.',
  },
  {
    workspaceId: 'digital-twin',
    workspaceName: '2047 Digital Twin',
    migrationStatus: 'mapped_pending_migration',
    requiredIndicators: ['IND-ECON-GDDP-CUR', 'IND-FORE-2047-GDDP', 'IND-POP-TOTAL'],
    administrativeLevels: ['state', 'district'],
    dataDependencies: ['vision2047Engine.ts', 'apDistricts.ts'],
    knownGaps: ['Direct AP_DISTRICTS import instead of UnifiedDataService'],
    migrationPlan: 'Wrap baseline inputs with UnifiedDataService and explicit simulation provenance.',
  },
  {
    workspaceId: 'investment',
    workspaceName: 'Investment & Monte Carlo',
    migrationStatus: 'mapped_pending_migration',
    requiredIndicators: ['IND-INV-INDUSTRY-SHARE', 'IND-INFRA-ACCESSIBILITY'],
    administrativeLevels: ['district'],
    dataDependencies: ['INVESTMENT_SECTORS', 'apDistricts.ts'],
    knownGaps: ['Project-level verified spatial investment dataset missing'],
    migrationPlan: 'Route district baseline & risk metadata through UnifiedDataService.',
  },
  {
    workspaceId: 'capital-optimizer',
    workspaceName: 'Capital Optimizer',
    migrationStatus: 'mapped_pending_migration',
    requiredIndicators: ['IND-FISC-CAPEX-ALLOC', 'IND-ECON-DEI'],
    administrativeLevels: ['state', 'district'],
    dataDependencies: ['budgetOptimizer.ts'],
    knownGaps: ['Road travel-time network graph missing'],
    migrationPlan: 'Consume canonical district IDs and provenance metadata from UnifiedDataService.',
  },
  {
    workspaceId: 'stress-lab',
    workspaceName: 'Shock Stress Lab',
    migrationStatus: 'mapped_pending_migration',
    requiredIndicators: ['IND-ECON-GDDP-CUR', 'IND-AGRI-GVA-SHARE'],
    administrativeLevels: ['district'],
    dataDependencies: ['stressTestEngine.ts'],
    knownGaps: ['Official IMD mandal rainfall hazard polygons missing'],
    migrationPlan: 'Label model-generated stress drawdowns via UnifiedDataService provenance.',
  },
  {
    workspaceId: 'ml-risk',
    workspaceName: 'ML Lab, SHAP & Risk',
    migrationStatus: 'mapped_pending_migration',
    requiredIndicators: ['IND-ECON-DEI', 'IND-ECON-GDDP-CUR'],
    administrativeLevels: ['district'],
    dataDependencies: ['src/ml/*'],
    knownGaps: ['N=26 sample size constraint'],
    migrationPlan: 'Expose dataset version & sample-size metadata from UnifiedDataService.',
  },
  {
    workspaceId: 'policy-ai',
    workspaceName: 'Policy & AI Research',
    migrationStatus: 'mapped_pending_migration',
    requiredIndicators: ['IND-ECON-DEI', 'IND-ECON-GDDP-CUR'],
    administrativeLevels: ['state', 'district'],
    dataDependencies: ['src/ai/*', 'POLICY_DOCUMENTS'],
    knownGaps: ['Official G.O. spatial attachments pending'],
    migrationPlan: 'Inject canonical provenance disclaimers into AI context.',
  },
  {
    workspaceId: 'policy-roi',
    workspaceName: 'Policy ROI & Corridors',
    migrationStatus: 'mapped_pending_migration',
    requiredIndicators: ['IND-INV-INDUSTRY-SHARE', 'IND-INFRA-ACCESSIBILITY'],
    administrativeLevels: ['district'],
    dataDependencies: ['policyIncentiveEngine.ts'],
    knownGaps: ['APIIC industrial park polygon boundaries missing'],
    migrationPlan: 'Use canonical district IDs and corridor metadata.',
  },
  {
    workspaceId: 'bi-exports',
    workspaceName: 'BI, Exports & Batch',
    migrationStatus: 'partially_migrated',
    requiredIndicators: ['IND-ECON-GDDP-CUR', 'IND-LIVE-CATTLE-13', 'IND-GIS-BOUNDARY-QUALITY'],
    administrativeLevels: ['state', 'district', 'historical_district_13'],
    dataDependencies: ['src/bi/semanticExport.ts', 'src/jobs/jobManager.ts'],
    knownGaps: ['Live Power BI DirectQuery warehouse not connected'],
    migrationPlan: 'Align semantic export provenance tables with UnifiedDataService.serializeApiResponse.',
  },
];

export interface ObservationQueryFilter {
  indicatorId?: string;
  administrativeUnitId?: string;
  administrativeLevel?: AdministrativeUnitLevel;
  referencePeriod?: string;
  provenance?: UnifiedProvenanceClassification[];
  excludeMissing?: boolean;
}

export class UnifiedDataService {
  private readonly datasetVersion = '2024-25-baseline-v1';

  public buildCoreObservations(referencePeriod = '2024-25'): CanonicalObservation[] {
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    const observations: CanonicalObservation[] = [];

    for (const row of analytics) {
      const d = row.district;
      const isHistorical = referencePeriod !== '2024-25';
      const targetYear = Number(referencePeriod.slice(0, 4));
      const histPoint = isHistorical ? d.history.find((h) => h.year === targetYear) : null;

      const gddpVal = isHistorical ? (histPoint?.gddpCurrentCr ?? null) : d.gddpCurrentCr;
      const gddpSafe = preserveMissingValue(gddpVal, 'ILLUSTRATIVE');

      observations.push({
        indicatorId: 'IND-ECON-GDDP-CUR',
        administrativeUnitId: d.id,
        administrativeLevel: 'district',
        value: gddpSafe.value,
        unit: 'INR Crore',
        referencePeriod,
        publicationDate: '2025-03-31',
        sourceName: 'AP Socio-Economic Survey Analytical Baseline (DS-001)',
        sourceUrlOrReference: 'src/data/apDistricts.ts',
        provenanceClassification: gddpSafe.provenance,
        validationStatus: gddpSafe.value === null ? 'missing' : 'unverified',
        datasetVersion: this.datasetVersion,
        ingestionTimestamp: null,
        isBackcastedOrSimulated: isHistorical,
      });

      if (!isHistorical) {
        observations.push(
          {
            indicatorId: 'IND-ECON-NDDP-CUR',
            administrativeUnitId: d.id,
            administrativeLevel: 'district',
            value: d.nddpCurrentCr,
            unit: 'INR Crore',
            referencePeriod,
            publicationDate: '2025-03-31',
            sourceName: 'AP Socio-Economic Survey Analytical Baseline (DS-001)',
            sourceUrlOrReference: 'src/data/apDistricts.ts',
            provenanceClassification: 'ILLUSTRATIVE',
            validationStatus: 'unverified',
            datasetVersion: this.datasetVersion,
            ingestionTimestamp: null,
          },
          {
            indicatorId: 'IND-ECON-PCI',
            administrativeUnitId: d.id,
            administrativeLevel: 'district',
            value: d.perCapitaIncomeRs,
            unit: 'INR / Person / Year',
            referencePeriod,
            publicationDate: '2025-03-31',
            sourceName: 'AP DES Baseline (25/26 PCI Reconciliation Pending)',
            sourceUrlOrReference: 'src/data/apDistricts.ts',
            provenanceClassification: 'ILLUSTRATIVE',
            validationStatus: 'unverified',
            datasetVersion: this.datasetVersion,
            ingestionTimestamp: null,
          },
          {
            indicatorId: 'IND-ECON-DEI',
            administrativeUnitId: d.id,
            administrativeLevel: 'district',
            value: row.deiScore,
            unit: 'Score (0-100)',
            referencePeriod,
            publicationDate: null,
            sourceName: 'Derived Analytical DEI Engine',
            sourceUrlOrReference: 'src/utils/analytics.ts',
            provenanceClassification: 'ILLUSTRATIVE',
            validationStatus: 'validated',
            datasetVersion: this.datasetVersion,
            ingestionTimestamp: null,
          },
          {
            indicatorId: 'IND-POP-TOTAL',
            administrativeUnitId: d.id,
            administrativeLevel: 'district',
            value: d.populationLakhs,
            unit: 'Lakhs',
            referencePeriod: '2011-Census-Scale',
            publicationDate: '2011-03-31',
            sourceName: 'Census of India (2011 Scale)',
            sourceUrlOrReference: 'https://censusindia.gov.in',
            provenanceClassification: 'ESTIMATED',
            validationStatus: 'pending',
            datasetVersion: this.datasetVersion,
            ingestionTimestamp: null,
          },
          {
            indicatorId: 'IND-LIVE-26-DISAGG',
            administrativeUnitId: d.id,
            administrativeLevel: 'district',
            value: null,
            unit: 'Headcount',
            referencePeriod: '2019',
            publicationDate: '2019-10-16',
            sourceName: 'DAHD 20th Livestock Census (13-District Only)',
            sourceUrlOrReference: 'https://dahd.nic.in',
            provenanceClassification: 'MISSING',
            validationStatus: 'missing',
            datasetVersion: this.datasetVersion,
            ingestionTimestamp: null,
            notes: 'Official 2019 livestock census is not disaggregated to 26 districts.',
          }
        );
      }
    }

    for (const obs of observations) {
      assertNoOfficialPromotionWithoutVerification(obs);
    }
    return observations;
  }

  public getLivestock13Observations(): CanonicalObservation[] {
    const observations: CanonicalObservation[] = [];
    for (const rec of HISTORICAL_LIVESTOCK_13) {
      observations.push({
        indicatorId: 'IND-LIVE-CATTLE-13',
        administrativeUnitId: rec.oldDistrictId,
        administrativeLevel: 'historical_district_13',
        value: rec.cattle2019,
        unit: 'Headcount',
        referencePeriod: '2019',
        publicationDate: '2019-10-16',
        sourceName: 'DAHD 20th Livestock Census (Baseline)',
        sourceUrlOrReference: 'https://dahd.nic.in',
        provenanceClassification: 'ILLUSTRATIVE',
        validationStatus: 'unverified',
        datasetVersion: 'livestock-2019-13dist-v1',
        ingestionTimestamp: null,
      });
      observations.push({
        indicatorId: 'IND-LIVE-BUFFALO-13',
        administrativeUnitId: rec.oldDistrictId,
        administrativeLevel: 'historical_district_13',
        value: rec.buffalo2019,
        unit: 'Headcount',
        referencePeriod: '2019',
        publicationDate: '2019-10-16',
        sourceName: 'DAHD 20th Livestock Census (Baseline)',
        sourceUrlOrReference: 'https://dahd.nic.in',
        provenanceClassification: 'ILLUSTRATIVE',
        validationStatus: 'unverified',
        datasetVersion: 'livestock-2019-13dist-v1',
        ingestionTimestamp: null,
      });
    }
    return observations;
  }

  public getObservations(filter: ObservationQueryFilter = {}): CanonicalObservation[] {
    const period = filter.referencePeriod ?? '2024-25';
    let list = [
      ...this.buildCoreObservations(period),
      ...this.getLivestock13Observations(),
    ];

    if (filter.indicatorId) {
      list = list.filter((o) => o.indicatorId === filter.indicatorId);
    }
    if (filter.administrativeUnitId) {
      const resolvedDistrict = resolveCanonicalDistrictId(filter.administrativeUnitId);
      const targetId = resolvedDistrict ?? filter.administrativeUnitId;
      list = list.filter((o) => o.administrativeUnitId === targetId);
    }
    if (filter.administrativeLevel) {
      list = list.filter((o) => o.administrativeLevel === filter.administrativeLevel);
    }
    if (filter.provenance && filter.provenance.length > 0) {
      list = filterObservationsByProvenance(list, filter.provenance);
    }
    if (filter.excludeMissing) {
      list = list.filter((o) => o.provenanceClassification !== 'MISSING' && o.value !== null);
    }
    return list;
  }

  public validateUnitCompatibility(indicatorIdA: string, indicatorIdB: string): void {
    assertUnitsCompatible(indicatorIdA, indicatorIdB);
  }

  public validatePeriodCompatibility(periodA: string, periodB: string): void {
    assertPeriodsCompatible(periodA, periodB);
  }

  public getQualitySummary() {
    return computeDataQualityScorecard();
  }

  public getDatasetVersionInfo() {
    return {
      datasetVersion: this.datasetVersion,
      registeredIndicatorsCount: CANONICAL_INDICATOR_REGISTRY.length,
      availableIndicatorsCount: CANONICAL_INDICATOR_REGISTRY.filter(
        (i) => i.availabilityStatus === 'available'
      ).length,
      missingIndicatorsCount: CANONICAL_INDICATOR_REGISTRY.filter(
        (i) => i.availabilityStatus === 'missing'
      ).length,
    };
  }

  public serializeApiResponse<T>(observations: CanonicalObservation<T>[]) {
    return {
      schemaVersion: '1.0',
      datasetVersion: this.datasetVersion,
      isOfficialGovernmentCertification: false,
      count: observations.length,
      observations,
    };
  }

  public getIndicatorDefinition(id: string) {
    return getCanonicalIndicator(id);
  }
}

export const defaultUnifiedDataService = new UnifiedDataService();
