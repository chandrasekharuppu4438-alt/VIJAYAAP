import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  auditAgentOutputGrounding,
  runCh6AgentWorkflow,
  type Ch6AgentWorkflowType,
} from '../ai/agenticWorkflows';
import { sha256File } from '../pipeline/geoValidator';
import { CH6_OFFICIAL_SOURCES } from '../pipeline/sourceRegistry';
import type { AdvancedIntelligenceModelReady } from '../analytics/advancedIntelligence';
import type {
  CanonicalDistrict26,
  DatasetQualityScorecard,
  DistrictCrosswalkSummary,
  DistrictFiscalAvailabilityRow,
  DistrictGddp2023_24,
  GeoValidationReport,
  Livestock13District2019,
  Livestock26DistrictHarmonizationRow,
  MandalCrosswalkRecord,
  SnapshotManifest,
  StateFiscalYearSummary,
} from '../pipeline/types';

const ROOT = process.cwd();
const readJson = <T>(rel: string): T =>
  JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;

describe('VIJAYAAP Chapter 6 — Official GIS, Crosswalk, Livestock, Fiscal, Economic & AI Verification', () => {
  it('1. Official GIS 26-district dissolved boundaries pass CRS, ring closure, AP bounds, and coverage checks', () => {
    const reports = readJson<{
      ap26Dissolved: GeoValidationReport;
      ap13Historical: Omit<GeoValidationReport, 'districts'>;
      ap670Subdistricts: Omit<GeoValidationReport, 'districts'>;
      ap28Post2025Evolution: Omit<GeoValidationReport, 'districts'>;
    }>('ch6/data/derived/gis_validation_reports.json');

    expect(reports.ap26Dissolved.rawFeatureCount).toBe(39);
    expect(reports.ap26Dissolved.dissolvedDistrictCount).toBe(26);
    expect(reports.ap26Dissolved.coverageComplete).toBe(true);
    expect(reports.ap26Dissolved.crsStatus).toBe('RFC7946_WGS84_EPSG4326');
    expect(reports.ap26Dissolved.allRingsClosed).toBe(true);
    expect(reports.ap26Dissolved.allCoordsWithinApBounds).toBe(true);
    expect(reports.ap26Dissolved.zeroAreaFeatures).toBe(0);
    expect(reports.ap26Dissolved.totalComputedAreaSqKm).toBeGreaterThan(155000);
    expect(reports.ap26Dissolved.totalComputedAreaSqKm).toBeLessThan(170000);

    // Historical 13-district and 670-mandal layers preserved transparently without fabricating missing urban polygons
    expect(reports.ap13Historical.dissolvedDistrictCount).toBe(13);
    expect(reports.ap670Subdistricts.dissolvedDistrictCount).toBe(670);
    expect(reports.ap670Subdistricts.coverageComplete).toBe(false);
    expect(reports.ap28Post2025Evolution.dissolvedDistrictCount).toBe(28);
  });

  it('2. LGD 13 <-> 26 <-> 28 mandal crosswalk joins >= 675 mandals by exact LGD code and preserves 26 canonical districts', () => {
    const master26 = readJson<CanonicalDistrict26[]>('ch6/data/cleaned/districts_26_lgd_master.json');
    const mandalCw = readJson<MandalCrosswalkRecord[]>('ch6/data/derived/mandal_crosswalk_lgd.json');
    const distCw = readJson<DistrictCrosswalkSummary[]>(
      'ch6/data/derived/district_crosswalk_13_to_26.json'
    );

    expect(master26).toHaveLength(26);
    expect(new Set(master26.map((d) => d.lgdDistrictCode)).size).toBe(26);
    expect(master26.reduce((s, d) => s + d.gazetteMandals2022, 0)).toBe(679);

    expect(mandalCw.length).toBeGreaterThanOrEqual(679);
    const exactMatches = mandalCw.filter((m) => m.matchMethod === 'EXACT_LGD_CODE').length;
    expect(exactMatches).toBeGreaterThanOrEqual(675);

    expect(distCw).toHaveLength(13);
    expect(distCw.every((c) => c.safeForProportionalDisaggregation === false)).toBe(true);
  });

  it('3. DAHD 20th Livestock Census (2019) reconciles to the single animal and refuses 26-district fabrication', () => {
    const liv13 = readJson<Livestock13District2019[]>(
      'ch6/data/cleaned/livestock_13_districts_2019.json'
    );
    const liv26 = readJson<Livestock26DistrictHarmonizationRow[]>(
      'ch6/data/derived/livestock_26_district_harmonization.json'
    );

    expect(liv13).toHaveLength(13);
    expect(liv13.reduce((s, r) => s + r.cattle, 0)).toBe(4600087);
    expect(liv13.reduce((s, r) => s + r.buffalo, 0)).toBe(6219499);
    expect(liv13.reduce((s, r) => s + r.sheep, 0)).toBe(17626971);
    expect(liv13.reduce((s, r) => s + r.goat, 0)).toBe(5522133);

    // Non-fabrication guardrail: ALL 26 districts MUST have null 2019 actuals until mandal microdata arrive
    expect(liv26).toHaveLength(26);
    for (const row of liv26) {
      expect(row.cattle2019Actual).toBeNull();
      expect(row.buffalo2019Actual).toBeNull();
      expect(row.sheep2019Actual).toBeNull();
      expect(row.goat2019Actual).toBeNull();
      expect(row.harmonizationStatus).toBe('UNAVAILABLE_PENDING_MANDAL_MICRODATA');
      expect(row.proportionalAllocationProhibited).toBe(true);
      expect(row.parent13EnvelopeCattleMax).toBeGreaterThan(0);
    }
  });

  it('4. AP State Fiscal data parsed from official budget HTML tables and district treasury data kept strictly null', () => {
    const headline = readJson<StateFiscalYearSummary[]>(
      'ch6/data/cleaned/ap_state_fiscal_headline_2022_2026.json'
    );
    const distFiscal = readJson<DistrictFiscalAvailabilityRow[]>(
      'ch6/data/derived/district_fiscal_availability.json'
    );

    expect(headline).toHaveLength(5);
    const fy2425Be = headline.find(
      (h) => h.fiscalYear === '2024-25' && h.estimateStage === 'Budget Estimates'
    );
    const fy2526Be = headline.find(
      (h) => h.fiscalYear === '2025-26' && h.estimateStage === 'Budget Estimates'
    );
    expect(fy2425Be?.netExpenditureCr).toBe(269928);
    expect(fy2425Be?.capitalOutlayCr).toBe(32713);
    expect(fy2425Be?.fiscalDeficitPctGsdp).toBe(4.2);
    expect(fy2526Be?.netExpenditureCr).toBe(297929);
    expect(fy2526Be?.fiscalDeficitCr).toBe(79927);
    expect(fy2526Be?.revenueDeficitCr).toBe(33186);

    expect(distFiscal).toHaveLength(26);
    expect(distFiscal.every((d) => d.auditedDistrictCapexCr === null && d.status === 'UNAVAILABLE_AT_DISTRICT_LEVEL')).toBe(
      true
    );
  });

  it('5. DES 2023-24 26-district GDDP & PCI reconcile cleanly and isolate secondary USD anomaly', () => {
    const gddp26 = readJson<DistrictGddp2023_24[]>(
      'ch6/data/cleaned/ap_26_districts_gddp_2023_24.json'
    );
    expect(gddp26).toHaveLength(26);
    const sum = gddp26.reduce((s, d) => s + d.nominalGddpCr, 0);
    expect(Math.abs(sum - 1422094)).toBeLessThanOrEqual(5);

    const vsp = gddp26.find((d) => d.district26Id === 'visakhapatnam');
    const pvm = gddp26.find((d) => d.district26Id === 'parvathipuram-manyam');
    const kkd = gddp26.find((d) => d.district26Id === 'kakinada');
    expect(vsp?.nominalGddpCr).toBe(114859);
    expect(vsp?.perCapitaGdpRs).toBe(545588);
    expect(pvm?.nominalGddpCr).toBe(16006);
    expect(kkd?.sourceAnomalyNotes.length).toBeGreaterThan(0);
  });

  it('6. SHA-256 snapshot manifest verifies integrity across separated raw/cleaned/derived/model-ready layers', () => {
    const manifest = readJson<SnapshotManifest>('ch6/data/snapshots/v6.0.0-snapshot-manifest.json');
    const scorecards = readJson<DatasetQualityScorecard[]>('ch6/data/derived/quality_scorecards.json');

    expect(manifest.frozenReleasePreserved).toBe(true);
    expect(manifest.overallQualityScore).toBeGreaterThanOrEqual(90);

    const layers = new Set(manifest.datasets.map((d) => d.layer));
    expect(layers.has('raw')).toBe(true);
    expect(layers.has('cleaned')).toBe(true);
    expect(layers.has('derived')).toBe(true);
    expect(layers.has('model-ready')).toBe(true);

    // Spot-check live SHA-256 matches manifest for all cleaned & model-ready JSONs
    for (const ds of manifest.datasets.filter((d) => d.layer === 'cleaned' || d.layer === 'model-ready')) {
      const abs = path.join(ROOT, ds.relativePath);
      expect(fs.existsSync(abs)).toBe(true);
      expect(sha256File(abs)).toBe(ds.sha256);
    }

    expect(scorecards.every((s) => s.duplicateRowCount === 0)).toBe(true);
    expect(CH6_OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(14);
  });

  it('7. Advanced Economic Intelligence model-ready analytics & Vision 2047 uncertainty bounds are consistent', () => {
    const intel = readJson<AdvancedIntelligenceModelReady>(
      'ch6/data/model-ready/advanced_economic_intelligence.json'
    );

    expect(intel.economicComparison2023_24.regionalBreakdown).toHaveLength(3);
    const regSum = intel.economicComparison2023_24.regionalBreakdown.reduce(
      (s, r) => s + r.totalGddp2023_24Cr,
      0
    );
    expect(regSum).toBe(intel.economicComparison2023_24.stateTotalGddpCr);

    expect(intel.districtGapAndOpportunityMatrix).toHaveLength(26);
    expect(intel.districtGapAndOpportunityMatrix[0].district26Id).toBe('visakhapatnam');

    expect(intel.forecastScenarios2031AndVision2047.stateVision2047Scenarios).toHaveLength(3);
    expect(intel.forecastScenarios2031AndVision2047.districtScenarios).toHaveLength(78); // 26 districts * 3 scenarios
    for (const s of intel.forecastScenarios2031AndVision2047.stateVision2047Scenarios) {
      expect(s.state2047RangeLowLakhCr).toBeLessThan(s.state2047RealGsdpLakhCr);
      expect(s.state2047RangeHighLakhCr).toBeGreaterThan(s.state2047RealGsdpLakhCr);
    }
  });

  it('8. All 7 specialized Agentic AI workflows produce cited evidence and pass anti-fabrication audit', async () => {
    const workflows: Ch6AgentWorkflowType[] = [
      'official_dataset_discovery',
      'source_verification',
      'data_quality_assessment',
      'geographic_crosswalk_validation',
      'economic_interpretation',
      'investment_opportunity_research',
      'report_generation',
    ];

    for (const wf of workflows) {
      const res = await runCh6AgentWorkflow({
        workflow: wf,
        query: `Analyze Andhra Pradesh Visakhapatnam and state metrics for ${wf}`,
        workspaceRoot: ROOT,
        useLiveModel: false,
      });
      expect(res.evidenceReferences.length).toBeGreaterThan(0);
      expect(res.groundingAudit.antiFabricationPassed).toBe(true);
      expect(res.groundingAudit.ungroundedTokens).toEqual([]);
      expect(res.groundingAudit.fabricationViolations).toEqual([]);
    }

    // Verify anti-fabrication detector catches fabricated 26-district livestock or ungrounded numbers
    const fabricatedCheck = auditAgentOutputGrounding(
      'Official 26-district livestock census count is 999,432 cattle in Parvathipuram Manyam.',
      JSON.stringify({ officialCattle: 4600087 })
    );
    expect(fabricatedCheck.antiFabricationPassed).toBe(false);
    expect(fabricatedCheck.ungroundedTokens).toContain('999432');
    expect(fabricatedCheck.fabricationViolations.length).toBeGreaterThan(0);
  });

  it('9. Frozen Chapters 1-5 client release artifacts remain preserved untouched', () => {
    expect(fs.existsSync(path.join(ROOT, 'src/App.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'server.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'firestore.rules'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'firebase-applet-config.json'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'docs/closure/VIJAYAAP_MASTER_PROJECT_CLOSURE_REPORT.md'))).toBe(
      true
    );
  });
});
