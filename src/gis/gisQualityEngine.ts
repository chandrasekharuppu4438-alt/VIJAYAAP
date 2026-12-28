import type { FeatureCollection } from 'geojson';
import { AP_DISTRICTS } from '../data/apDistricts';
import { AP_DISTRICT_GEO, AP_HUB_LATLNG, buildDistrictFeatureCollection } from '../data/apGeoJson';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../utils/analytics';
import {
  AdministrativeHierarchyIndex,
  defaultAdministrativeHierarchy,
} from './administrativeHierarchy';
import { evaluateAdministrativeQuality } from './administrativeQuality';
import { evaluateAttributeQuality } from './attributeQuality';
import { evaluateGeometryQuality } from './geometryQuality';
import type { GisIngestionPipeline } from './gisIngestionPipeline';
import type { GisLayerDefinition } from './gisLayers';
import { defaultGisLayerService, GisLayerRegistryService } from './gisLayerService';
import type {
  AttributeValidationRules,
  GisCertificationState,
  GisLayerQualityAssessment,
  GisQualityHistoryEntry,
  GisQualityOverviewReport,
  QualityWeights,
} from './gisQualityTypes';
import { evaluateProvenanceQuality } from './provenanceQuality';
import {
  computeDimensionScores,
  computeOverallQualityScore,
  DEFAULT_GIS_QUALITY_WEIGHTS,
  determineCertificationState,
  validateQualityWeights,
} from './qualityScoring';

const MAX_QUALITY_HISTORY = 50;

function buildHubFeatureCollection(
  filterType?: 'port' | 'airport' | 'sez'
): FeatureCollection {
  const prefixMap: Record<'port' | 'airport' | 'sez', string> = {
    port: 'port-',
    airport: 'air-',
    sez: 'sez-',
  };
  const entries = Object.entries(AP_HUB_LATLNG).filter(([id]) =>
    filterType ? id.startsWith(prefixMap[filterType]) : true
  );
  return {
    type: 'FeatureCollection',
    features: entries.map(([id, latLng]) => ({
      type: 'Feature',
      id,
      properties: {
        id,
        name: id,
        type: id.startsWith('port-') ? 'port' : id.startsWith('air-') ? 'airport' : 'sez',
      },
      geometry: {
        type: 'Point',
        coordinates: [latLng[1], latLng[0]],
      },
    })),
  };
}

function buildDistrictCentroidFeatureCollection(): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: AP_DISTRICTS.map((d) => {
      const geo = AP_DISTRICT_GEO[d.id];
      return {
        type: 'Feature',
        id: d.id,
        properties: { id: d.id, name: d.name, code: d.code },
        geometry: {
          type: 'Point',
          coordinates: [geo.latLng[1], geo.latLng[0]],
        },
      };
    }),
  };
}

export class GisQualityEngine {
  private readonly history: GisQualityHistoryEntry[] = [];
  private cachedDistrictFc: FeatureCollection | null = null;

  private getDistrictBaselineFc(): FeatureCollection {
    if (!this.cachedDistrictFc) {
      const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
      this.cachedDistrictFc = buildDistrictFeatureCollection(analytics);
    }
    return this.cachedDistrictFc;
  }

  public resolveLayerFeatureCollection(
    layer: GisLayerDefinition,
    ingestionPipeline?: GisIngestionPipeline
  ): FeatureCollection | null {
    const ingested = ingestionPipeline?.getLatestDataset(layer.id);
    if (ingested) {
      return ingested.featureCollection;
    }
    if (!layer.geometryAvailable) {
      return null;
    }
    if (layer.id === 'layer-district-centroids-26') {
      return buildDistrictCentroidFeatureCollection();
    }
    if (layer.id === 'layer-ports-ap') {
      return buildHubFeatureCollection('port');
    }
    if (layer.id === 'layer-airports-ap') {
      return buildHubFeatureCollection('airport');
    }
    if (layer.id === 'layer-sezs-ap') {
      return buildHubFeatureCollection('sez');
    }
    if (layer.geometryType === 'Polygon' || layer.geometryType === 'MultiPolygon') {
      return this.getDistrictBaselineFc();
    }
    return null;
  }

  public assessLayer(
    layer: GisLayerDefinition,
    options: {
      featureCollection?: FeatureCollection | null;
      attributeRules?: AttributeValidationRules;
      weights?: Partial<QualityWeights>;
      hierarchy?: AdministrativeHierarchyIndex;
      ingestionPipeline?: GisIngestionPipeline;
    } = {}
  ): GisLayerQualityAssessment {
    const assessedAtUtc = new Date().toISOString();
    const appliedWeights = validateQualityWeights(options.weights ?? DEFAULT_GIS_QUALITY_WEIGHTS);
    const hierarchy = options.hierarchy ?? defaultAdministrativeHierarchy;
    const fc =
      options.featureCollection !== undefined
        ? options.featureCollection
        : this.resolveLayerFeatureCollection(layer, options.ingestionPipeline);

    const authoritativeBoundaryVerified =
      layer.dataClassification === 'OFFICIAL_VERIFIED' &&
      layer.ingestionLifecycle?.officialProvenanceVerified === true;

    const geometryReport = evaluateGeometryQuality(fc, layer.crs, {
      authoritativeBoundaryVerified,
      checkPolygonBboxOverlaps:
        layer.administrativeLevel === 'district' || layer.administrativeLevel === 'mandal',
    });

    const attributeReport = evaluateAttributeQuality(fc, options.attributeRules);
    const adminReport = evaluateAdministrativeQuality(layer.administrativeLevel, hierarchy);
    const provenanceReport = evaluateProvenanceQuality(layer, geometryReport, adminReport);

    const dimensionScores = computeDimensionScores(
      layer,
      geometryReport,
      attributeReport,
      adminReport,
      provenanceReport
    );
    const overallScore = computeOverallQualityScore(dimensionScores, appliedWeights);
    const { state: certificationState, eligibleForOfficial } = determineCertificationState(
      layer,
      geometryReport,
      attributeReport,
      adminReport,
      provenanceReport
    );

    const issues = [
      ...geometryReport.issues,
      ...attributeReport.issues,
      ...adminReport.issues,
      ...provenanceReport.issues,
    ];

    const missingEvidence: string[] = [];
    if (!geometryReport.geometryAvailable) missingEvidence.push('Vector geometry missing');
    if (!provenanceReport.sha256Present) missingEvidence.push('SHA-256 checksum missing');
    if (!provenanceReport.explicitOfficialAttestation) {
      missingEvidence.push('Official government attestation missing');
    }

    const failedChecks = issues.filter((i) => i.severity === 'error').map((i) => i.message);
    const warnings = issues.filter((i) => i.severity === 'warning').map((i) => i.message);

    return {
      layerId: layer.id,
      layerName: layer.name,
      assessedAtUtc,
      isAnalyticalAssessment: true,
      isOfficialGovernmentCertification: false,
      dimensionScores,
      appliedWeights,
      overallScore,
      certificationState,
      certificationEligibleForOfficial: eligibleForOfficial,
      provenanceClassification: layer.dataClassification,
      missingEvidence,
      failedChecks,
      warnings,
      issues,
      geometryReport,
      attributeReport,
      administrativeReport: adminReport,
      provenanceReport,
    };
  }

  public assessAllLayers(
    options: {
      layerService?: GisLayerRegistryService;
      weights?: Partial<QualityWeights>;
      hierarchy?: AdministrativeHierarchyIndex;
      ingestionPipeline?: GisIngestionPipeline;
      recordHistory?: boolean;
      triggeredBy?: string;
    } = {}
  ): GisQualityOverviewReport {
    const layerService = options.layerService ?? defaultGisLayerService;
    const appliedWeights = validateQualityWeights(options.weights ?? DEFAULT_GIS_QUALITY_WEIGHTS);
    const layers = layerService.getAllLayers();

    const assessments = layers.map((layer) =>
      this.assessLayer(layer, {
        weights: appliedWeights,
        hierarchy: options.hierarchy,
        ingestionPipeline: options.ingestionPipeline,
      })
    );

    const stateCounts: Record<GisCertificationState, number> = {
      NOT_ASSESSED: 0,
      ASSESSMENT_IN_PROGRESS: 0,
      QUALITY_PASSED: 0,
      QUALITY_PASSED_WITH_WARNINGS: 0,
      QUALITY_FAILED: 0,
      OFFICIAL_VERIFICATION_PENDING: 0,
      OFFICIALLY_VERIFIED: 0,
    };

    let sumScore = 0;
    for (const a of assessments) {
      stateCounts[a.certificationState] += 1;
      sumScore += a.overallScore;
    }

    const overallScore =
      assessments.length > 0 ? Number((sumScore / assessments.length).toFixed(2)) : 0;
    const assessedAtUtc = new Date().toISOString();

    if (options.recordHistory) {
      this.history.unshift({
        assessmentId: `QA-${Date.now().toString(36)}`,
        assessedAtUtc,
        overallScore,
        assessedLayerCount: assessments.length,
        stateCounts,
        triggeredBy: options.triggeredBy ?? 'system',
      });
      if (this.history.length > MAX_QUALITY_HISTORY) {
        this.history.length = MAX_QUALITY_HISTORY;
      }
    }

    return {
      assessedAtUtc,
      isAnalyticalAssessment: true,
      isOfficialGovernmentCertification: false,
      disclaimer:
        'Internal analytical quality assessment only; numerical scores never constitute official government certification.',
      overallScore,
      appliedWeights,
      totalLayers: assessments.length,
      stateCounts,
      layers: assessments,
    };
  }

  public getHistory(): GisQualityHistoryEntry[] {
    return [...this.history];
  }
}

export const defaultGisQualityEngine = new GisQualityEngine();
