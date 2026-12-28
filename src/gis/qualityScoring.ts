import type { IndicatorClassification } from '../types/economic';
import type { GisLayerDefinition } from './gisLayers';
import type {
  AdministrativeQualityReport,
  AttributeQualityReport,
  GeometryQualityReport,
  GisCertificationState,
  ProvenanceQualityReport,
  QualityDimensionScores,
  QualityWeights,
} from './gisQualityTypes';

export const DEFAULT_GIS_QUALITY_WEIGHTS: QualityWeights = {
  sourceReliability: 0.2,
  geometryValidity: 0.2,
  attributeCompleteness: 0.15,
  administrativeConsistency: 0.15,
  geographicCoverage: 0.1,
  temporalFreshness: 0.1,
  ingestionIntegrity: 0.1,
};

const SOURCE_RELIABILITY_SCORE: Record<IndicatorClassification, number> = {
  OFFICIAL_VERIFIED: 100,
  DERIVED_FROM_OFFICIAL: 75,
  OFFICIAL_PENDING_VALIDATION: 60,
  ESTIMATED: 45,
  ILLUSTRATIVE: 25,
  MISSING: 0,
};

export function validateQualityWeights(weights: Partial<QualityWeights>): QualityWeights {
  const merged: QualityWeights = {
    sourceReliability: weights.sourceReliability ?? DEFAULT_GIS_QUALITY_WEIGHTS.sourceReliability,
    geometryValidity: weights.geometryValidity ?? DEFAULT_GIS_QUALITY_WEIGHTS.geometryValidity,
    attributeCompleteness:
      weights.attributeCompleteness ?? DEFAULT_GIS_QUALITY_WEIGHTS.attributeCompleteness,
    administrativeConsistency:
      weights.administrativeConsistency ?? DEFAULT_GIS_QUALITY_WEIGHTS.administrativeConsistency,
    geographicCoverage: weights.geographicCoverage ?? DEFAULT_GIS_QUALITY_WEIGHTS.geographicCoverage,
    temporalFreshness: weights.temporalFreshness ?? DEFAULT_GIS_QUALITY_WEIGHTS.temporalFreshness,
    ingestionIntegrity: weights.ingestionIntegrity ?? DEFAULT_GIS_QUALITY_WEIGHTS.ingestionIntegrity,
  };

  const vals = Object.values(merged);
  if (vals.some((v) => !Number.isFinite(v) || v < 0 || v > 1)) {
    throw new Error('Quality weights must be finite numbers between 0 and 1.');
  }
  const sum = vals.reduce((acc, v) => acc + v, 0);
  if (Math.abs(sum - 1) > 0.01) {
    throw new Error(`Quality weights must sum to 1.0 (received ${sum.toFixed(4)}).`);
  }
  return merged;
}

export function computeDimensionScores(
  layer: GisLayerDefinition,
  geometryReport: GeometryQualityReport,
  attributeReport: AttributeQualityReport,
  adminReport: AdministrativeQualityReport,
  provenanceReport: ProvenanceQualityReport
): QualityDimensionScores {
  const sourceReliability = SOURCE_RELIABILITY_SCORE[layer.dataClassification];

  // Missing geometry must score 0 on geometry, attributes, coverage, and integrity
  const geometryValidity = !geometryReport.geometryAvailable
    ? 0
    : geometryReport.structurallyValid
      ? geometryReport.authoritativeBoundaryVerified
        ? 100
        : 70
      : Math.max(
          0,
          Math.round(
            (1 -
              geometryReport.invalidFeatureCount /
                Math.max(1, geometryReport.featureCount)) *
              50
          )
        );

  const attributeCompleteness = !attributeReport.evaluated
    ? 0
    : Math.max(
        0,
        Math.min(
          100,
          attributeReport.completenessPct -
            attributeReport.duplicateIdentifiers.length * 20
        )
      );

  let administrativeConsistency = 0;
  if (layer.administrativeLevel === 'hub' || layer.administrativeLevel === 'state') {
    administrativeConsistency = adminReport.duplicateAdminIds.length === 0 ? 75 : 25;
  } else if (layer.administrativeLevel === 'district') {
    const ratio = adminReport.availableDistrictCount / adminReport.expectedDistrictCount;
    administrativeConsistency = Math.round(
      Math.min(1, ratio) * (adminReport.baselineReportedMandalCount === 679 ? 100 : 80)
    );
  } else if (layer.administrativeLevel === 'mandal') {
    const ratio = adminReport.availableMandalCount / adminReport.expectedMandalCount;
    administrativeConsistency = Math.round(Math.min(1, ratio) * 100);
  }

  const geographicCoverage = !geometryReport.geometryAvailable
    ? 0
    : layer.administrativeLevel === 'district'
      ? Math.round(Math.min(1, geometryReport.featureCount / 26) * 100)
      : layer.administrativeLevel === 'mandal'
        ? Math.round(Math.min(1, geometryReport.featureCount / 679) * 100)
        : geometryReport.featureCount > 0
          ? 70
          : 0;

  let temporalFreshness = 0;
  if (layer.lastUpdatedDate) {
    const ts = Date.parse(layer.lastUpdatedDate);
    if (!Number.isNaN(ts)) {
      const ageYears = Math.max(0, (Date.now() - ts) / (1000 * 60 * 60 * 24 * 365.25));
      temporalFreshness = ageYears <= 2 ? 100 : ageYears <= 5 ? 70 : ageYears <= 10 ? 45 : 25;
    }
  }

  const ingestionIntegrity = !geometryReport.geometryAvailable
    ? 0
    : (provenanceReport.sha256Present ? 50 : 15) +
      (provenanceReport.dataVersion > 0 ? 30 : 10) +
      (provenanceReport.downloadOrApiEvidencePresent ? 20 : 0);

  return {
    sourceReliability,
    geometryValidity,
    attributeCompleteness,
    administrativeConsistency,
    geographicCoverage,
    temporalFreshness,
    ingestionIntegrity,
  };
}

export function computeOverallQualityScore(
  scores: QualityDimensionScores,
  weights: QualityWeights = DEFAULT_GIS_QUALITY_WEIGHTS
): number {
  const weighted =
    scores.sourceReliability * weights.sourceReliability +
    scores.geometryValidity * weights.geometryValidity +
    scores.attributeCompleteness * weights.attributeCompleteness +
    scores.administrativeConsistency * weights.administrativeConsistency +
    scores.geographicCoverage * weights.geographicCoverage +
    scores.temporalFreshness * weights.temporalFreshness +
    scores.ingestionIntegrity * weights.ingestionIntegrity;

  return Number(weighted.toFixed(2));
}

export function determineCertificationState(
  layer: GisLayerDefinition,
  geometryReport: GeometryQualityReport,
  attributeReport: AttributeQualityReport,
  adminReport: AdministrativeQualityReport,
  provenanceReport: ProvenanceQualityReport
): { state: GisCertificationState; eligibleForOfficial: boolean } {
  if (layer.availabilityStatus === 'missing' || !geometryReport.geometryAvailable) {
    return { state: 'QUALITY_FAILED', eligibleForOfficial: false };
  }

  if (!geometryReport.structurallyValid || attributeReport.duplicateIdentifiers.length > 0) {
    return { state: 'QUALITY_FAILED', eligibleForOfficial: false };
  }

  const meetsOfficialCriteria =
    provenanceReport.officialSourceVerified &&
    provenanceReport.explicitOfficialAttestation &&
    provenanceReport.sha256Present &&
    geometryReport.authoritativeBoundaryVerified &&
    adminReport.consistent;

  if (meetsOfficialCriteria) {
    return { state: 'OFFICIALLY_VERIFIED', eligibleForOfficial: true };
  }

  if (layer.dataClassification === 'OFFICIAL_PENDING_VALIDATION') {
    return { state: 'OFFICIAL_VERIFICATION_PENDING', eligibleForOfficial: false };
  }

  const hasWarnings =
    geometryReport.issues.some((i) => i.severity === 'warning' || i.severity === 'error') ||
    attributeReport.issues.some((i) => i.severity === 'warning' || i.severity === 'error') ||
    adminReport.issues.some((i) => i.severity === 'warning' || i.severity === 'error') ||
    layer.dataClassification === 'ILLUSTRATIVE' ||
    layer.dataClassification === 'ESTIMATED';

  if (hasWarnings) {
    return { state: 'QUALITY_PASSED_WITH_WARNINGS', eligibleForOfficial: false };
  }

  return { state: 'QUALITY_PASSED', eligibleForOfficial: false };
}
