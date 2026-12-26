import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts.ts';
import {
  buildOfficialDistrictCsvTemplate,
  parseAndValidateOfficialDistrictCsv,
} from '../src/utils/datasetImporter.ts';

describe('Phase 7 Official DES 26-District CSV Dataset Importer & Validator', () => {
  it('generates a 26-district official CSV template that round-trips with zero errors and zero diffs', () => {
    const csv = buildOfficialDistrictCsvTemplate(AP_DISTRICTS);
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(27);
    expect(lines[0]).toContain('districtId,districtName,gddpCurrentCr');

    const report = parseAndValidateOfficialDistrictCsv(csv, AP_DISTRICTS);
    expect(report.fileErrors).toHaveLength(0);
    expect(report.totalDataRows).toBe(26);
    expect(report.invalidRows).toHaveLength(0);
    expect(report.validRows).toHaveLength(26);

    for (const row of report.validRows) {
      expect(row.diff.gddpDeltaPct).toBe(0);
      expect(row.diff.pciDeltaPct).toBe(0);
      expect(row.diff.popDeltaPct).toBe(0);
      expect(row.diff.mandalsDelta).toBe(0);
    }
  });

  it('neutralizes spreadsheet formula-injection prefixes when building CSV templates', () => {
    const sample = {
      ...AP_DISTRICTS[0],
      name: '=CMD|calc',
    };
    const csv = buildOfficialDistrictCsvTemplate([sample]);
    expect(csv).toContain("'=CMD|calc");
  });

  it('validates modified rows matched by ID or Name and calculates exact baseline deltas', () => {
    const vsp = AP_DISTRICTS.find((d) => d.id === 'visakhapatnam')!;
    const skl = AP_DISTRICTS.find((d) => d.id === 'srikakulam')!;

    const newVspGddp = Number((vsp.gddpCurrentCr * 1.1).toFixed(1));
    const newVspNddp = Number((newVspGddp * 0.9).toFixed(1));
    const newVspPci = Math.round(vsp.perCapitaIncomeRs * 1.05);
    const newVspPop = Number((vsp.populationLakhs * 1.02).toFixed(2));
    const newVspMandals = vsp.mandals + 1;

    const csv = [
      'districtId,districtName,gddpCurrentCr,nddpCurrentCr,perCapitaIncomeRs,populationLakhs,mandals,agricultureSharePct,industrySharePct,servicesSharePct,sourceRef,referenceYear',
      `visakhapatnam,Visakhapatnam,${newVspGddp},${newVspNddp},${newVspPci},${newVspPop},${newVspMandals},10.0,38.0,52.0,"DES AP 2025-26 Release",2025-26`,
      `,${skl.name},${skl.gddpCurrentCr},${skl.nddpCurrentCr},${skl.perCapitaIncomeRs},${skl.populationLakhs},${skl.mandals},${skl.agricultureSharePct},${skl.industrySharePct},${skl.servicesSharePct},DES Quick Est,2025-26`,
    ].join('\n');

    const report = parseAndValidateOfficialDistrictCsv(csv, AP_DISTRICTS);
    expect(report.fileErrors).toHaveLength(0);
    expect(report.invalidRows).toHaveLength(0);
    expect(report.validRows).toHaveLength(2);

    const vspRow = report.validRows.find((r) => r.districtId === 'visakhapatnam')!;
    expect(vspRow.diff.gddpDeltaPct).toBeCloseTo(10.0, 1);
    expect(vspRow.diff.pciDeltaPct).toBeCloseTo(5.0, 1);
    expect(vspRow.diff.popDeltaPct).toBeCloseTo(2.0, 1);
    expect(vspRow.diff.mandalsDelta).toBe(1);
    expect(vspRow.sourceRef).toBe('DES AP 2025-26 Release');
    expect(vspRow.referenceYear).toBe('2025-26');

    const sklRow = report.validRows.find((r) => r.districtId === 'srikakulam')!;
    expect(sklRow.districtName).toBe(skl.name);
    expect(sklRow.diff.gddpDeltaPct).toBe(0);
  });

  it('rejects unknown districts, duplicates, NDDP > GDDP, invalid GVA share sums, and bad mandal counts', () => {
    const csv = [
      'districtId,districtName,gddpCurrentCr,nddpCurrentCr,perCapitaIncomeRs,populationLakhs,mandals,agricultureSharePct,industrySharePct,servicesSharePct',
      // Row 2: Valid Visakhapatnam
      'visakhapatnam,Visakhapatnam,165000,149000,495000,22.5,11,10.0,40.0,50.0',
      // Row 3: Duplicate Visakhapatnam
      'visakhapatnam,Visakhapatnam,166000,150000,496000,22.5,11,10.0,40.0,50.0',
      // Row 4: Unknown district
      'unknown_district,Atlantis,50000,45000,200000,15.0,20,30.0,30.0,40.0',
      // Row 5: NDDP > GDDP
      'guntur,Guntur,75000,82000,290000,21.0,18,25.0,25.0,50.0',
      // Row 6: GVA shares sum to 92% (outside 99-101%)
      'krishna,Krishna,80000,72000,310000,18.0,25,30.0,30.0,32.0',
      // Row 7: Non-integer mandals and out-of-range PCI
      'tirupati,Tirupati,95000,85000,500,21.5,24.5,25.0,30.0,45.0',
    ].join('\n');

    const report = parseAndValidateOfficialDistrictCsv(csv, AP_DISTRICTS);
    expect(report.fileErrors).toHaveLength(0);
    expect(report.validRows).toHaveLength(1);
    expect(report.validRows[0].districtId).toBe('visakhapatnam');
    expect(report.invalidRows).toHaveLength(5);

    expect(report.invalidRows[0].errors.some((e) => e.includes('Duplicate row'))).toBe(true);
    expect(report.invalidRows[1].errors.some((e) => e.includes('Unknown Andhra Pradesh district'))).toBe(true);
    expect(report.invalidRows[2].errors.some((e) => e.includes('nddpCurrentCr'))).toBe(true);
    expect(report.invalidRows[3].errors.some((e) => e.includes('99.0%–101.0%'))).toBe(true);
    expect(report.invalidRows[4].errors.some((e) => e.includes('mandals'))).toBe(true);
    expect(report.invalidRows[4].errors.some((e) => e.includes('perCapitaIncomeRs'))).toBe(true);
  });

  it('rejects empty CSVs, header-only CSVs, and CSVs missing required columns', () => {
    const emptyReport = parseAndValidateOfficialDistrictCsv('   ', AP_DISTRICTS);
    expect(emptyReport.fileErrors.length).toBeGreaterThan(0);

    const headerOnly = parseAndValidateOfficialDistrictCsv(
      'districtId,gddpCurrentCr,nddpCurrentCr,perCapitaIncomeRs,populationLakhs,mandals,agricultureSharePct,industrySharePct,servicesSharePct',
      AP_DISTRICTS
    );
    expect(headerOnly.fileErrors.some((e) => e.includes('at least one district data row'))).toBe(true);

    const missingCols = parseAndValidateOfficialDistrictCsv(
      'districtId,gddpCurrentCr\nvisakhapatnam,165000',
      AP_DISTRICTS
    );
    expect(missingCols.fileErrors.some((e) => e.includes('Missing required CSV columns'))).toBe(true);
  });
});
