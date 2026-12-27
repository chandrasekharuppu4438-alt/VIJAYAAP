import type { GisLayerDefinition } from './gisLayers';
import type {
  AdministrativeQualityReport,
  GeometryQualityReport,
  ProvenanceQualityReport,
  QualityIssue,
} from './gisQualityTypes';

export function evaluateProvenanceQuality(
  layer: GisLayerDefinition,
  geometryReport: GeometryQualityReport,
  adminReport: AdministrativeQualityReport
): ProvenanceQualityReport {
  const sourceOrganizationPresent = Boolean(layer.sourceName && layer.sourceName.trim().length > 0);
  const officialSourceVerified = layer.dataClassification === 'OFFICIAL_VERIFIED';
  const downloadOrApiEvidencePresent = Boolean(layer.sourceUrl || layer.sha256);
  const acquisitionTimestampPresent = Boolean(layer.lastUpdatedDate);
  const licensePresent = Boolean(
    layer.ingestionLifecycle ||
      layer.sourceName.includes('OpenStreetMap') ||
      layer.sourceUrl
  );
  const sha256Present = Boolean(layer.sha256 && /^[a-f0-9]{64}$/i.test(layer.sha256));
  const dataVersion = layer.dataVersion ?? 0;
  const geometryValidated = geometryReport.structurallyValid;
  const administrativeVerified =
    layer.ingestionLifecycle?.administrativeRelationshipVerified ??
    (adminReport.consistent && layer.administrativeLevel !== 'mandal');
  const explicitOfficialAttestation =
    layer.ingestionLifecycle?.officialProvenanceVerified === true &&
    layer.dataClassification === 'OFFICIAL_VERIFIED';

  const issues: QualityIssue[] = [];
  if (!sha256Present) {
    issues.push({
      code: 'MISSING_SHA256_PROVENANCE',
      severity: layer.geometryAvailable ? 'warning' : 'error',
      category: 'provenance',
      message: 'No SHA-256 ingestion checksum recorded for this layer.',
    });
  }
  if (!explicitOfficialAttestation) {
    issues.push({
      code: 'OFFICIAL_ATTESTATION_PENDING',
      severity: layer.dataClassification === 'MISSING' ? 'error' : 'info',
      category: 'provenance',
      message: `Layer classification is ${layer.dataClassification}; explicit official government attestation is not verified.`,
    });
  }

  return {
    sourceOrganizationPresent,
    officialSourceVerified,
    downloadOrApiEvidencePresent,
    acquisitionTimestampPresent,
    licensePresent,
    sha256Present,
    dataVersion,
    geometryValidated,
    administrativeVerified,
    explicitOfficialAttestation,
    provenanceClassification: layer.dataClassification,
    issues,
  };
}
