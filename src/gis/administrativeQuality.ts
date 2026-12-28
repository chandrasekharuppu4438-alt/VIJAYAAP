import { AP_DISTRICTS } from '../data/apDistricts';
import { OFFICIAL_AP_MANDAL_COUNT } from '../ingestion/dataQualityEngine';
import {
  AdministrativeHierarchyIndex,
  defaultAdministrativeHierarchy,
} from './administrativeHierarchy';
import type { AdministrativeLevel } from './administrativeTypes';
import type { AdministrativeQualityReport, QualityIssue } from './gisQualityTypes';

export function evaluateAdministrativeQuality(
  targetLevel: AdministrativeLevel | 'hub',
  hierarchy: AdministrativeHierarchyIndex = defaultAdministrativeHierarchy
): AdministrativeQualityReport {
  const summary = hierarchy.validateHierarchy();
  const districts = hierarchy.filterByLevel('district');
  const mandals = hierarchy.filterByLevel('mandal');

  const baselineReportedMandalCount = AP_DISTRICTS.reduce((sum, d) => sum + d.mandals, 0);
  const mandalDiscrepancyNote = `Baseline apDistricts.ts sums to ${baselineReportedMandalCount} mandals vs ${OFFICIAL_AP_MANDAL_COUNT} official AP Gazette mandals (G.O.Ms.No. 165–192, Apr 2022). ${mandals.length} mandal records are currently populated in hierarchy.`;

  const duplicateAdminIds: string[] = [];
  const invalidParentReferences: string[] = [];
  const unassignedRecords: string[] = [];

  for (const issue of summary.issues) {
    if (issue.code === 'DUPLICATE_ADMIN_ID' && issue.unitId) {
      duplicateAdminIds.push(issue.unitId);
    } else if (issue.code === 'INVALID_PARENT_LEVEL' && issue.unitId) {
      invalidParentReferences.push(issue.unitId);
    } else if (issue.code === 'ORPHAN_PARENT' && issue.unitId) {
      unassignedRecords.push(issue.unitId);
    }
  }

  // Check conflicting district names (case-insensitive duplicates)
  const seenNames = new Map<string, string>();
  const conflictingDistrictNames: string[] = [];
  for (const d of districts) {
    const key = d.name.trim().toLowerCase();
    if (seenNames.has(key)) {
      conflictingDistrictNames.push(d.name);
    } else {
      seenNames.set(key, d.id);
    }
  }

  let coverageGapCount = 0;
  if (targetLevel === 'district') {
    coverageGapCount = Math.max(0, 26 - districts.length);
  } else if (targetLevel === 'mandal') {
    coverageGapCount = Math.max(0, OFFICIAL_AP_MANDAL_COUNT - mandals.length);
  }

  const issues: QualityIssue[] = [];
  if (baselineReportedMandalCount !== OFFICIAL_AP_MANDAL_COUNT) {
    issues.push({
      code: 'MANDAL_COUNT_DISCREPANCY_680_VS_679',
      severity: 'warning',
      category: 'administrative',
      message: mandalDiscrepancyNote,
      affectedCount: Math.abs(baselineReportedMandalCount - OFFICIAL_AP_MANDAL_COUNT),
    });
  }
  if (coverageGapCount > 0) {
    issues.push({
      code: 'ADMIN_COVERAGE_GAP',
      severity: 'error',
      category: 'administrative',
      message: `${coverageGapCount} ${targetLevel} record(s) missing from verified hierarchy.`,
      affectedCount: coverageGapCount,
    });
  }
  if (duplicateAdminIds.length > 0) {
    issues.push({
      code: 'DUPLICATE_ADMIN_IDS',
      severity: 'error',
      category: 'administrative',
      message: `Duplicate administrative IDs: ${duplicateAdminIds.join(', ')}.`,
      affectedCount: duplicateAdminIds.length,
    });
  }
  if (invalidParentReferences.length > 0 || unassignedRecords.length > 0) {
    issues.push({
      code: 'INVALID_PARENT_HIERARCHY',
      severity: 'error',
      category: 'administrative',
      message: `Invalid or orphan parent references detected (${invalidParentReferences.length + unassignedRecords.length}).`,
      affectedCount: invalidParentReferences.length + unassignedRecords.length,
    });
  }

  const consistent =
    duplicateAdminIds.length === 0 &&
    invalidParentReferences.length === 0 &&
    unassignedRecords.length === 0 &&
    conflictingDistrictNames.length === 0 &&
    coverageGapCount === 0;

  return {
    expectedDistrictCount: 26,
    availableDistrictCount: districts.length,
    expectedMandalCount: OFFICIAL_AP_MANDAL_COUNT,
    baselineReportedMandalCount,
    availableMandalCount: mandals.length,
    mandalDiscrepancyNote,
    duplicateAdminIds,
    invalidParentReferences,
    unassignedRecords,
    conflictingDistrictNames,
    coverageGapCount,
    consistent,
    issues,
  };
}
