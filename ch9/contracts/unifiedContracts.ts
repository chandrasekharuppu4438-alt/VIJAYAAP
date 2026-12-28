import { z } from 'zod';
import type { DataValidationStatus } from '../../ch7/core/types.ts';

/**
 * VIJAYAAP Chapter 9 — Shared Versioned Integration Contracts (v2.0.0)
 *
 * Bridges the frozen Chapters 1–5 client application (2024–25 calibrated analytical baseline)
 * with the Chapter 6–8 verified official data foundation (Snapshot v6.0.0) and analytical engines
 * without conflating reporting periods, geographies, or epistemic certainty levels.
 */
export const UNIFIED_CONTRACT_VERSION = '2.0.0' as const;
export const UNIFIED_RELEASE_ID = 'VIJAYAAP-Unified-RC-9.0.0' as const;

/**
 * Strict six-category epistemic separation required across all unified API responses and UI panels.
 */
export type DataEpistemicClass =
  | 'OFFICIAL_OBSERVATION'
  | 'DERIVED_CALCULATION'
  | 'MODEL_ESTIMATE'
  | 'CONDITIONAL_PROJECTION'
  | 'ILLUSTRATIVE_ASSUMPTION'
  | 'UNAVAILABLE_OFFICIAL_DATA';

export const UNAVAILABLE_OFFICIAL_DATA_SENTINEL = 'UNAVAILABLE_OFFICIAL_DATA' as const;

export function mapCh7StatusToEpistemicClass(status: DataValidationStatus): DataEpistemicClass {
  switch (status) {
    case 'VERIFIED_OFFICIAL':
      return 'OFFICIAL_OBSERVATION';
    case 'VERIFIED_DERIVED':
      return 'DERIVED_CALCULATION';
    case 'STATE_BENCHMARK_ONLY':
      return 'OFFICIAL_OBSERVATION';
    case 'HEURISTIC_DECISION_SUPPORT':
      return 'MODEL_ESTIMATE';
    case 'ILLUSTRATIVE_SCENARIO':
      return 'CONDITIONAL_PROJECTION';
    case 'UNAVAILABLE_OFFICIAL_DATA':
      return 'UNAVAILABLE_OFFICIAL_DATA';
  }
}

export interface UnifiedProvenanceRecord {
  contractVersion: typeof UNIFIED_CONTRACT_VERSION;
  snapshotVersion: string;
  sourceId: string;
  sourceAuthority: string;
  datasetPath: string;
  sha256: string;
  reportingPeriod: string;
  geographyLevel:
    | 'STATE_AP'
    | 'DISTRICTS_26_CURRENT'
    | 'DISTRICTS_13_HISTORICAL'
    | 'MANDALS_679_GAZETTE_2022'
    | 'MANDALS_688_LGD_ACTIVE'
    | 'VILLAGES_17954_LGD';
  epistemicClass: DataEpistemicClass;
  unit: string;
  transformationNote?: string;
}

export interface UnifiedMetricValue<T> {
  value: T | null;
  status: DataEpistemicClass;
  unavailableReason?: string;
  provenance: UnifiedProvenanceRecord;
}

export interface UnifiedDistrictIdentity {
  /** Canonical kebab-case slug verified identical across Ch1–5 and Ch6–7 (26/26 exact match). */
  districtId: string;
  /** Original Ch1–5 internal district code (e.g. AP-VSP). */
  legacyCode: string;
  /** Official 3-digit LGD District Code (502–755). */
  lgdDistrictCode: number;
  districtName: string;
  headquarters: string;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  historicalGeography: {
    predecessor13Label: string;
    predecessor13Districts: Array<{ oldDistrict13Name: string; oldDistrict13LgdCode: number }>;
    census2001Code: string | null;
    census2011Code: string | null;
    splitComplexity: 'DIRECT_SUBSET_SINGLE_PARENT' | 'MULTI_PARENT_REORGANISATION';
  };
  currentGeography: {
    gazetteMandals2022: number;
    lgdActiveMandals: number;
    lgdVillagesCount: number;
    geoAreaSqKmOfficial: number | null;
    centroidLngLat: [number, number] | null;
    post2025EvolutionNote: string | null;
    villageBoundaryGeometryAvailable: false;
  };
}

export interface UnifiedDistrictRecord {
  identity: UnifiedDistrictIdentity;
  /** Official FY 2023–24 DES observations (never merged with 2024–25 calibrated baseline). */
  officialEconomics2023_24: {
    gddpCr: UnifiedMetricValue<number>;
    perCapitaIncomeRs: UnifiedMetricValue<number>;
    stateSharePct: UnifiedMetricValue<number>;
    impliedPopulationLakhs: UnifiedMetricValue<number>;
    economicDensityCrPerSqKm: UnifiedMetricValue<number>;
    gddpRank: number;
    pciRank: number;
    pciGapVsStateAvgPct: number;
  };
  /** Preserved Ch1–5 calibrated 2024–25 analytical baseline (explicitly separated by reporting period). */
  calibratedBaseline2024_25: {
    reportingPeriod: '2024–25 Calibrated Analytical Baseline';
    epistemicClass: 'MODEL_ESTIMATE';
    gddpCurrentCr: number;
    perCapitaIncomeRs: number;
    realGrowthPct: number;
    deiScore: number;
    deiRank: number;
    devClass: string;
    corridorTag: string;
    note: string;
  };
  /** Strict anti-fabrication livestock status (13-district actuals preserved; 26-district null). */
  livestockStatus: {
    district26Actual2019: UnifiedMetricValue<number>;
    parent13EnvelopeTotalMax: number;
    methodologyNote: string;
  };
  /** Strict anti-fabrication district fiscal status (State PRS verified; District CFMS null). */
  fiscalStatus: {
    districtAuditedRevenueCr: UnifiedMetricValue<number>;
    districtAuditedCapexCr: UnifiedMetricValue<number>;
    stateContextNote: string;
  };
  /** Heuristic decision-support investment priority (explicitly tagged MODEL_ESTIMATE). */
  investmentPriority: {
    epistemicClass: 'MODEL_ESTIMATE';
    isOfficialGovernmentRanking: false;
    priorityRank: number;
    priorityIndex: number;
    riskAdjustedScore: number;
    dataReliabilityScore: number;
    priorityBand: string;
    topRecommendedSectors: string[];
  };
  /** Conditional 2034 & 2047 scenario bands (explicitly tagged CONDITIONAL_PROJECTION). */
  conditionalProjections: {
    epistemicClass: 'CONDITIONAL_PROJECTION';
    conservative2034RealCr: number;
    baseline2034RealCr: number;
    optimistic2034RealCr: number;
    conservative2047RealCr: number;
    baseline2047RealCr: number;
    optimistic2047RealCr: number;
    uncertaintyDisclosure: string;
  };
}

export interface UnifiedResponseEnvelope<T> {
  contractVersion: typeof UNIFIED_CONTRACT_VERSION;
  releaseId: typeof UNIFIED_RELEASE_ID;
  snapshotVersion: string;
  generatedAt: string;
  epistemicSummary: DataEpistemicClass[];
  data: T;
  disclosures: string[];
}

export function wrapUnifiedResponse<T>(
  snapshotVersion: string,
  epistemicSummary: DataEpistemicClass[],
  data: T,
  disclosures: string[] = []
): UnifiedResponseEnvelope<T> {
  return {
    contractVersion: UNIFIED_CONTRACT_VERSION,
    releaseId: UNIFIED_RELEASE_ID,
    snapshotVersion,
    generatedAt: new Date().toISOString(),
    epistemicSummary,
    data,
    disclosures,
  };
}

// --- Shared Zod Validation Schemas for /api/v2/* ---

export const UnifiedDistrictQuerySchema = z.object({
  region: z.enum(['North Andhra', 'Coastal Andhra', 'Rayalaseema']).optional(),
  search: z.string().trim().max(80).optional(),
});

export const UnifiedDistrictIdParamSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]{2,64}$/, 'Invalid canonical district identifier format.');

export const UnifiedTaskIdParamSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{4,48}$/, 'Invalid AI task identifier format.');

export const UnifiedExportFormatSchema = z.enum(['csv', 'json', 'markdown']);

export type UnifiedRole = 'admin' | 'analyst' | 'anonymous';

export interface AuthenticatedPrincipal {
  uid: string;
  email: string;
  emailVerified: boolean;
  role: 'admin' | 'analyst';
  displayName: string;
  authMode: 'firebase_id_token' | 'verified_test_principal';
}
