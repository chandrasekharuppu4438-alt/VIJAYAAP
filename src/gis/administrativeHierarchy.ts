import { AP_DISTRICTS } from '../data/apDistricts';
import { OFFICIAL_AP_MANDAL_COUNT } from '../ingestion/dataQualityEngine';
import type { DistrictRecord } from '../types/economic';
import type {
  AdministrativeLevel,
  AdministrativeRecordStatus,
  AdministrativeUnit,
  HierarchyCoverageSummary,
  HierarchyValidationIssue,
} from './administrativeTypes';

const VALID_PARENT_LEVEL: Record<AdministrativeLevel, AdministrativeLevel | null> = {
  state: null,
  district: 'state',
  mandal: 'district',
  village: 'mandal',
};

export function buildBaselineAdministrativeUnits(
  districts: DistrictRecord[] = AP_DISTRICTS
): AdministrativeUnit[] {
  const units: AdministrativeUnit[] = [
    {
      id: 'state-ap',
      code: 'AP',
      name: 'Andhra Pradesh',
      level: 'state',
      parentId: null,
      expectedChildrenCount: 26,
      hasBoundaryGeometry: false,
      classification: 'OFFICIAL_PENDING_VALIDATION',
      recordStatus: 'pending_validation',
      sourceRef: 'AP Reorganisation Gazette (G.O.Ms.No. 165–192, Apr 2022)',
    },
  ];

  for (const d of districts) {
    units.push({
      id: d.id,
      code: d.code,
      name: d.name,
      level: 'district',
      parentId: 'state-ap',
      region: d.region,
      predecessor13: d.predecessor13,
      expectedChildrenCount: d.mandals,
      hasBoundaryGeometry: true, // Synthetic 8-vertex illustrative ring only
      classification: 'ILLUSTRATIVE',
      recordStatus: 'pending_validation',
      sourceRef: 'src/data/apDistricts.ts (2024–25 Illustrative Baseline; 680 mandals vs 679 official)',
    });
  }

  // Note: No fabricated mandal or village records are added here.
  // Missing 679 official mandals are tracked explicitly in coverage summary.
  return units;
}

export class AdministrativeHierarchyIndex {
  private readonly units: AdministrativeUnit[];
  private readonly byId = new Map<string, AdministrativeUnit>();

  constructor(units: AdministrativeUnit[] = buildBaselineAdministrativeUnits()) {
    this.units = [...units];
    for (const u of this.units) {
      if (!this.byId.has(u.id)) {
        this.byId.set(u.id, u);
      }
    }
  }

  public getAllUnits(): AdministrativeUnit[] {
    return [...this.units];
  }

  public getById(id: string): AdministrativeUnit | undefined {
    return this.byId.get(id);
  }

  public filterByLevel(level: AdministrativeLevel): AdministrativeUnit[] {
    return this.units.filter((u) => u.level === level);
  }

  public filterByStatus(status: AdministrativeRecordStatus): AdministrativeUnit[] {
    return this.units.filter((u) => u.recordStatus === status);
  }

  public getChildren(parentId: string): AdministrativeUnit[] {
    return this.units.filter((u) => u.parentId === parentId);
  }

  public getMandalsForDistrict(districtId: string): AdministrativeUnit[] {
    return this.units.filter((u) => u.level === 'mandal' && u.parentId === districtId);
  }

  public getDistrictForMandal(mandalId: string): AdministrativeUnit | undefined {
    const mandal = this.byId.get(mandalId);
    if (!mandal || mandal.level !== 'mandal' || !mandal.parentId) return undefined;
    const parent = this.byId.get(mandal.parentId);
    return parent?.level === 'district' ? parent : undefined;
  }

  public getParent(unitId: string): AdministrativeUnit | undefined {
    const unit = this.byId.get(unitId);
    if (!unit || !unit.parentId) return undefined;
    return this.byId.get(unit.parentId);
  }

  public validateHierarchy(): HierarchyCoverageSummary {
    const issues: HierarchyValidationIssue[] = [];
    const seenIds = new Set<string>();
    const tempById = new Map<string, AdministrativeUnit>();

    for (const u of this.units) {
      if (seenIds.has(u.id)) {
        issues.push({
          code: 'DUPLICATE_ADMIN_ID',
          severity: 'error',
          unitId: u.id,
          message: `Duplicate administrative identifier detected: "${u.id}".`,
        });
      } else {
        seenIds.add(u.id);
        tempById.set(u.id, u);
      }
    }

    for (const u of this.units) {
      const expectedParentLevel = VALID_PARENT_LEVEL[u.level];
      if (expectedParentLevel === null) {
        if (u.parentId !== null) {
          issues.push({
            code: 'INVALID_PARENT_LEVEL',
            severity: 'error',
            unitId: u.id,
            message: `State unit "${u.id}" must not have a parentId.`,
          });
        }
        continue;
      }

      if (!u.parentId || !tempById.has(u.parentId)) {
        issues.push({
          code: 'ORPHAN_PARENT',
          severity: 'error',
          unitId: u.id,
          message: `Unit "${u.id}" (${u.level}) references missing parentId "${String(u.parentId)}".`,
        });
        continue;
      }

      const parent = tempById.get(u.parentId)!;
      if (parent.level !== expectedParentLevel) {
        issues.push({
          code: 'INVALID_PARENT_LEVEL',
          severity: 'error',
          unitId: u.id,
          message: `Unit "${u.id}" (${u.level}) must have a "${expectedParentLevel}" parent, found "${parent.level}".`,
        });
      }
    }

    const districts = this.filterByLevel('district');
    const mandals = this.filterByLevel('mandal');
    const villages = this.filterByLevel('village');
    const reportedBaselineMandalSum = districts.reduce(
      (s, d) => s + (d.expectedChildrenCount ?? 0),
      0
    );

    if (districts.length !== 26) {
      issues.push({
        code: 'DISTRICT_COUNT_MISMATCH',
        severity: 'error',
        message: `Expected 26 districts for Andhra Pradesh, found ${districts.length}.`,
      });
    }

    const missingMandalRecords = Math.max(0, OFFICIAL_AP_MANDAL_COUNT - mandals.length);
    if (missingMandalRecords > 0 || reportedBaselineMandalSum !== OFFICIAL_AP_MANDAL_COUNT) {
      issues.push({
        code: 'MANDAL_EXPECTATION_GAP',
        severity: 'warning',
        message: `Available mandal records: ${mandals.length}/${OFFICIAL_AP_MANDAL_COUNT} official (baseline district mandal sum is ${reportedBaselineMandalSum}).`,
      });
    }

    return {
      stateCount: this.filterByLevel('state').length,
      expectedDistricts: 26,
      availableDistricts: districts.length,
      verifiedDistricts: districts.filter((d) => d.recordStatus === 'verified').length,
      pendingDistricts: districts.filter((d) => d.recordStatus === 'pending_validation').length,
      expectedMandalsOfficial: OFFICIAL_AP_MANDAL_COUNT,
      reportedBaselineMandalSum,
      availableMandalRecords: mandals.length,
      missingMandalRecords,
      availableVillageRecords: villages.length,
      issues,
    };
  }
}

export const defaultAdministrativeHierarchy = new AdministrativeHierarchyIndex();
