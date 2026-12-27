import type { IndicatorClassification } from '../types/economic';
import type { GeoJsonValidationResult } from './gisTypes';

export type GisCertificationState =
  | 'NOT_ASSESSED'
  | 'ASSESSMENT_IN_PROGRESS'
  | 'QUALITY_PASSED'
  | 'QUALITY_PASSED_WITH_WARNINGS'
  | 'QUALITY_FAILED'
  | 'OFFICIAL_VERIFICATION_PENDING'
  | 'OFFICIALLY_VERIFIED';

export interface QualityDimensionScores {
  sourceReliability: number;
  geometryValidity: number;
  attributeCompleteness: number;
  administrativeConsistency: number;
  geographicCoverage: number;
  temporalFreshness: number;
  ingestionIntegrity: number;
}

export interface QualityWeights {
  sourceReliability: number;
  geometryValidity: number;
  attributeCompleteness: number;
  administrativeConsistency: number;
  geographicCoverage: number;
  temporalFreshness: number;
  ingestionIntegrity: number;
}

export interface QualityIssue {
  code: string;
  severity: 'error' | 'warning' | 'info';
  category: 'geometry' | 'attribute' | 'administrative' | 'provenance' | 'coverage' | 'integrity';
  message: string;
  affectedCount?: number;
  featureId?: string;
}

export interface GeometryQualityReport {
  geometryAvailable: boolean;
  structurallyValid: boolean;
  authoritativeBoundaryVerified: boolean;
  featureCount: number;
  invalidFeatureCount: number;
  emptyGeometryCount: number;
  duplicateVertexFeatureCount: number;
  geometryTypeConsistent: boolean;
  bboxOverlapPairsCount: number;
  validation: GeoJsonValidationResult | null;
  issues: QualityIssue[];
}

export interface AttributeValidationRules {
  requiredFields?: string[];
  numericFields?: string[];
  dateFields?: string[];
  allowedCategories?: Record<string, string[]>;
}

export interface AttributeQualityReport {
  evaluated: boolean;
  featureCount: number;
  completenessPct: number;
  missingMandatoryFields: string[];
  nullValueCount: number;
  duplicateIdentifiers: string[];
  invalidNumericCount: number;
  invalidDateCount: number;
  unexpectedCategoryCount: number;
  issues: QualityIssue[];
}

export interface AdministrativeQualityReport {
  expectedDistrictCount: number;
  availableDistrictCount: number;
  expectedMandalCount: number;
  baselineReportedMandalCount: number;
  availableMandalCount: number;
  mandalDiscrepancyNote: string;
  duplicateAdminIds: string[];
  invalidParentReferences: string[];
  unassignedRecords: string[];
  conflictingDistrictNames: string[];
  coverageGapCount: number;
  consistent: boolean;
  issues: QualityIssue[];
}

export interface ProvenanceQualityReport {
  sourceOrganizationPresent: boolean;
  officialSourceVerified: boolean;
  downloadOrApiEvidencePresent: boolean;
  acquisitionTimestampPresent: boolean;
  licensePresent: boolean;
  sha256Present: boolean;
  dataVersion: number;
  geometryValidated: boolean;
  administrativeVerified: boolean;
  explicitOfficialAttestation: boolean;
  provenanceClassification: IndicatorClassification;
  issues: QualityIssue[];
}

export interface GisLayerQualityAssessment {
  layerId: string;
  layerName: string;
  assessedAtUtc: string;
  isAnalyticalAssessment: true;
  isOfficialGovernmentCertification: false;
  dimensionScores: QualityDimensionScores;
  appliedWeights: QualityWeights;
  overallScore: number;
  certificationState: GisCertificationState;
  certificationEligibleForOfficial: boolean;
  provenanceClassification: IndicatorClassification;
  missingEvidence: string[];
  failedChecks: string[];
  warnings: string[];
  issues: QualityIssue[];
  geometryReport: GeometryQualityReport;
  attributeReport: AttributeQualityReport;
  administrativeReport: AdministrativeQualityReport;
  provenanceReport: ProvenanceQualityReport;
}

export interface GisQualityHistoryEntry {
  assessmentId: string;
  assessedAtUtc: string;
  overallScore: number;
  assessedLayerCount: number;
  stateCounts: Record<GisCertificationState, number>;
  triggeredBy: string;
}

export interface GisQualityOverviewReport {
  assessedAtUtc: string;
  isAnalyticalAssessment: true;
  isOfficialGovernmentCertification: false;
  disclaimer: string;
  overallScore: number;
  appliedWeights: QualityWeights;
  totalLayers: number;
  stateCounts: Record<GisCertificationState, number>;
  layers: GisLayerQualityAssessment[];
}
