import { describe, expect, it } from 'vitest';
import {
  AdministrativeHierarchyIndex,
  buildBaselineAdministrativeUnits,
  defaultAdministrativeHierarchy,
} from '../src/gis/administrativeHierarchy';
import type { AdministrativeUnit } from '../src/gis/administrativeTypes';

describe('Phase 3 Stage 4 — Administrative Geography Hierarchy', () => {
  it('represents Andhra Pradesh state and all 26 districts with explicit missing 679 mandals', () => {
    const summary = defaultAdministrativeHierarchy.validateHierarchy();
    expect(summary.stateCount).toBe(1);
    expect(summary.expectedDistricts).toBe(26);
    expect(summary.availableDistricts).toBe(26);
    expect(summary.pendingDistricts).toBe(26);
    expect(summary.verifiedDistricts).toBe(0);
    expect(summary.expectedMandalsOfficial).toBe(679);
    expect(summary.reportedBaselineMandalSum).toBe(680);
    expect(summary.availableMandalRecords).toBe(0);
    expect(summary.missingMandalRecords).toBe(679);
    expect(summary.availableVillageRecords).toBe(0);
    expect(summary.issues.some((i) => i.code === 'MANDAL_EXPECTATION_GAP')).toBe(true);
    expect(summary.issues.some((i) => i.severity === 'error')).toBe(false);
  });

  it('supports filtering by administrative level and status, plus parent/child lookup', () => {
    const districts = defaultAdministrativeHierarchy.filterByLevel('district');
    expect(districts).toHaveLength(26);

    const pending = defaultAdministrativeHierarchy.filterByStatus('pending_validation');
    expect(pending).toHaveLength(27); // 1 state + 26 districts

    const vsp = defaultAdministrativeHierarchy.getById('visakhapatnam');
    expect(vsp?.name).toBe('Visakhapatnam');
    expect(defaultAdministrativeHierarchy.getParent('visakhapatnam')?.id).toBe('state-ap');
    expect(defaultAdministrativeHierarchy.getMandalsForDistrict('visakhapatnam')).toHaveLength(0);
  });

  it('supports district-to-mandal and reverse lookup when verified mandal records are provided', () => {
    const base = buildBaselineAdministrativeUnits();
    const withMandals: AdministrativeUnit[] = [
      ...base,
      {
        id: 'mdl-bheemunipatnam',
        code: 'BHM',
        name: 'Bheemunipatnam',
        level: 'mandal',
        parentId: 'visakhapatnam',
        hasBoundaryGeometry: false,
        classification: 'OFFICIAL_PENDING_VALIDATION',
        recordStatus: 'pending_validation',
        sourceRef: 'G.O.Ms.No. 168 (Example Test Record)',
      },
    ];
    const index = new AdministrativeHierarchyIndex(withMandals);
    expect(index.getMandalsForDistrict('visakhapatnam')).toHaveLength(1);
    expect(index.getDistrictForMandal('mdl-bheemunipatnam')?.id).toBe('visakhapatnam');
    expect(index.validateHierarchy().missingMandalRecords).toBe(678);
  });

  it('detects duplicate IDs, orphan parents, and invalid parent-child level hierarchies', () => {
    const base = buildBaselineAdministrativeUnits();
    const corrupted: AdministrativeUnit[] = [
      ...base,
      { ...base[1] }, // Duplicate ID
      {
        id: 'orphan-mandal',
        code: 'ORP',
        name: 'Orphan Mandal',
        level: 'mandal',
        parentId: 'non-existent-district',
        hasBoundaryGeometry: false,
        classification: 'MISSING',
        recordStatus: 'missing',
        sourceRef: 'Test',
      },
      {
        id: 'bad-level-mandal',
        code: 'BLM',
        name: 'Direct Under State',
        level: 'mandal',
        parentId: 'state-ap',
        hasBoundaryGeometry: false,
        classification: 'MISSING',
        recordStatus: 'missing',
        sourceRef: 'Test',
      },
    ];
    const summary = new AdministrativeHierarchyIndex(corrupted).validateHierarchy();
    const codes = new Set(summary.issues.map((i) => i.code));
    expect(codes.has('DUPLICATE_ADMIN_ID')).toBe(true);
    expect(codes.has('ORPHAN_PARENT')).toBe(true);
    expect(codes.has('INVALID_PARENT_LEVEL')).toBe(true);
  });
});
