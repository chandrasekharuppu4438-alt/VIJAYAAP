import type { IndicatorClassification, RegionName } from '../types/economic';

export type AdministrativeLevel = 'state' | 'district' | 'mandal' | 'village';

export type AdministrativeRecordStatus = 'verified' | 'pending_validation' | 'missing';

export interface AdministrativeUnit {
  id: string;
  code: string;
  name: string;
  level: AdministrativeLevel;
  parentId: string | null;
  region?: RegionName;
  predecessor13?: string;
  expectedChildrenCount?: number;
  hasBoundaryGeometry: boolean;
  classification: IndicatorClassification;
  recordStatus: AdministrativeRecordStatus;
  sourceRef: string;
}

export interface HierarchyValidationIssue {
  code:
    | 'DUPLICATE_ADMIN_ID'
    | 'ORPHAN_PARENT'
    | 'INVALID_PARENT_LEVEL'
    | 'DISTRICT_COUNT_MISMATCH'
    | 'MANDAL_EXPECTATION_GAP';
  severity: 'error' | 'warning';
  unitId?: string;
  message: string;
}

export interface HierarchyCoverageSummary {
  stateCount: number;
  expectedDistricts: number;
  availableDistricts: number;
  verifiedDistricts: number;
  pendingDistricts: number;
  expectedMandalsOfficial: number;
  reportedBaselineMandalSum: number;
  availableMandalRecords: number;
  missingMandalRecords: number;
  availableVillageRecords: number;
  issues: HierarchyValidationIssue[];
}
