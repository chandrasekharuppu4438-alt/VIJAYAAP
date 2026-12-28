import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { loadCh7IntegratedDataStore } from '../core/dataIntegrationLayer';
import { buildAll26DistrictProfiles } from '../engines/districtIntelligenceEngine';
import {
  buildInvestmentPrioritization,
  CH7_SCORING_WEIGHTS,
} from '../engines/investmentPrioritizationEngine';
import {
  getDefaultScenarioConfig,
  runInvestmentScenarioModel,
} from '../engines/scenarioModellingEngine';
import {
  buildGisSpatialIntelligence,
  buildLivestockHistoricalIntelligence,
} from '../engines/livestockAndGisEngine';
import { Ch7AgenticOrchestrator } from '../ai/orchestrator';
import { createCh7ExpressApp } from '../server/ch7Server';
import { ScenarioConfigSchema } from '../core/types';
import type { Ch7AiWorkflowFunction } from '../core/types';

const WORKSPACE_ROOT = process.cwd();

describe('VIJAYAAP Chapter 7 — Integrated 26-District Intelligence & Decision Support', () => {
  const store = loadCh7IntegratedDataStore(WORKSPACE_ROOT);
  const profiles = buildAll26DistrictProfiles(store);
  const prioritization = buildInvestmentPrioritization(store, profiles);
  const livestock = buildLivestockHistoricalIntelligence(store);
  const gis = buildGisSpatialIntelligence(store, profiles, prioritization.priorityCorridors);
  const app = createCh7ExpressApp(WORKSPACE_ROOT);

  describe('1. Centralized Data Integration & Cryptographic Provenance Integrity', () => {
    it('verifies SHA-256 checksums for all 13 Chapter 6 raw datasets against v6.0.0 manifest', () => {
      expect(store.manifest.snapshotVersion).toBe('v6.0.0');
      expect(store.rawChecksumAudit).toHaveLength(13);
      expect(store.allRawChecksumsValid).toBe(true);
      for (const audit of store.rawChecksumAudit) {
        expect(audit.verified).toBe(true);
        expect(audit.expectedSha256).toBe(audit.actualSha256);
        expect(audit.actualSha256).toHaveLength(64);
      }
    });

    it('binds all 11 platform modules with provenance hashes and explicit gap disclosures', () => {
      expect(store.moduleBindings).toHaveLength(11);
      const moduleIds = new Set(store.moduleBindings.map((m) => m.moduleId));
      expect(moduleIds.has('executive_dashboard')).toBe(true);
      expect(moduleIds.has('district_comparator')).toBe(true);
      expect(moduleIds.has('gis_spatial_intelligence')).toBe(true);
      expect(moduleIds.has('livestock_analytics')).toBe(true);
      expect(moduleIds.has('fiscal_intelligence')).toBe(true);
      expect(moduleIds.has('sectoral_economic_analytics')).toBe(true);
      expect(moduleIds.has('investment_opportunity_analysis')).toBe(true);
      expect(moduleIds.has('forecasting_engines')).toBe(true);
      expect(moduleIds.has('vision_2047_digital_twin')).toBe(true);
      expect(moduleIds.has('policy_simulation')).toBe(true);
      expect(moduleIds.has('agentic_ai_research')).toBe(true);
      for (const binding of store.moduleBindings) {
        expect(binding.connectedDatasetIds.length).toBeGreaterThan(0);
        expect(Object.keys(binding.sha256Digests).length).toBe(binding.connectedDatasetIds.length);
      }
    });
  });

  describe('2. 26-District Intelligence Engine & Anti-Fabrication Controls', () => {
    it('covers all 26 canonical Andhra Pradesh districts with exact DES FY 2023-24 GDDP total', () => {
      expect(profiles).toHaveLength(26);
      const uniqueIds = new Set(profiles.map((p) => p.districtId));
      const uniqueLgd = new Set(profiles.map((p) => p.lgdDistrictCode));
      expect(uniqueIds.size).toBe(26);
      expect(uniqueLgd.size).toBe(26);

      const gddpSum = profiles.reduce((acc, p) => acc + (p.gddp2023_24Cr.value ?? 0), 0);
      expect(gddpSum).toBe(1422096);
    });

    it('strictly preserves null / UNAVAILABLE_OFFICIAL_DATA for unacquired 26-district metrics', () => {
      for (const p of profiles) {
        expect(p.gddp2023_24Cr.provenance.validationStatus).toBe('VERIFIED_OFFICIAL');
        expect(p.livestock.district26Actual2019.value).toBeNull();
        expect(p.livestock.district26Actual2019.provenance.validationStatus).toBe(
          'UNAVAILABLE_OFFICIAL_DATA'
        );
        expect(p.fiscal.districtAuditedRevenueCr.value).toBeNull();
        expect(p.fiscal.districtAuditedCapexCr.value).toBeNull();
        expect(p.fiscal.districtAuditedSchemeSpendCr.value).toBeNull();
        expect(p.sectoralAvailability.districtAgricultureGvaCr.value).toBeNull();
        expect(p.employmentAndSocial.plfsLfprPct.value).toBeNull();
        expect(p.employmentAndSocial.udiseGerSecondaryPct.value).toBeNull();
        expect(p.employmentAndSocial.nfhs5ImrPer1000.value).toBeNull();
      }
    });
  });

  describe('3. Geographic Crosswalk, GIS Boundaries & Historical Livestock Governance', () => {
    it('separately versions 679 Gazette mandals vs 688 active LGD mandals and never fabricates 18 missing urban polygons', () => {
      expect(gis.crs).toContain('EPSG:4326');
      expect(gis.districtHeatmapMetrics).toHaveLength(26);
      expect(gis.simplified26DistrictGeometries).toHaveLength(26);
      expect(gis.mandalVersioningComparison.gazette2022ReferenceCount).toBe(679);
      expect(gis.mandalVersioningComparison.activeLgdPost2025Count).toBe(688);
      expect(gis.mandalVersioningComparison.openHistoricalPolygonsCount).toBe(670);
      expect(gis.mandalVersioningComparison.missingPolygonsVsActiveLgd).toBe(18);
      expect(gis.villageCoverageGovernance.totalLgdVillagesInDirectory).toBe(17954);
      expect(gis.villageCoverageGovernance.villageBoundaryGeometryAvailable).toBe(false);

      const [minLng, minLat, maxLng, maxLat] = gis.mapBoundingBox;
      expect(minLng).toBeGreaterThan(76);
      expect(maxLng).toBeLessThan(86);
      expect(minLat).toBeGreaterThan(12);
      expect(maxLat).toBeLessThan(20);
    });

    it('preserves exact 13-district 2019 livestock totals (33,968,690) and refuses 26-district fabrication', () => {
      expect(livestock.original13District2019).toHaveLength(13);
      const total2019 = livestock.original13District2019.reduce(
        (acc, d) => acc + d.totalMajorLivestock2019,
        0
      );
      expect(total2019).toBe(33968690);
      for (const d of livestock.original13District2019) {
        expect(d.historicalAreaSqKm).toBeGreaterThan(1000);
        expect(d.livestockDensityPerSqKm).toBeGreaterThan(50);
      }

      expect(livestock.current26DistrictEnvelopes).toHaveLength(26);
      for (const env of livestock.current26DistrictEnvelopes) {
        expect(env.actual2019Count).toBeNull();
        expect(
          env.parent13EnvelopeCattleMax +
            env.parent13EnvelopeBuffaloMax +
            env.parent13EnvelopeSheepMax +
            env.parent13EnvelopeGoatMax
        ).toBeGreaterThan(0);
      }
    });
  });

  describe('4. Transparent 10-Factor Investment Prioritization Engine', () => {
    it('maintains exact 100% weight sum, 26 district scores, 7 sector scores, 182 matrix cells, and 5 corridors', () => {
      const weightSum = CH7_SCORING_WEIGHTS.reduce((s, w) => s + w.weightPct, 0);
      expect(CH7_SCORING_WEIGHTS).toHaveLength(10);
      expect(weightSum).toBe(100);

      expect(prioritization.districtRankings).toHaveLength(26);
      expect(prioritization.sectorRankings).toHaveLength(7);
      expect(prioritization.districtSectorMatrix).toHaveLength(182);
      expect(prioritization.priorityCorridors).toHaveLength(5);

      for (const r of prioritization.districtRankings) {
        expect(r.methodologyBadge).toBe(
          'HEURISTIC_DECISION_SUPPORT_INDEX_NOT_OFFICIAL_GOVT_RANKING'
        );
        expect(r.criterionBreakdown).toHaveLength(10);
        expect(r.districtInvestmentPriorityIndex).toBeGreaterThan(0);
        expect(r.districtInvestmentPriorityIndex).toBeLessThanOrEqual(100);
        expect(r.explainabilitySummary.length).toBeGreaterThan(20);
      }
    });
  });

  describe('5. Conditional Investment Scenario Modelling & Forecast Reproducibility', () => {
    const targets = profiles.map((p) => ({
      districtId: p.districtId,
      districtName: p.districtName,
      base2023_24GddpCr: p.gddp2023_24Cr.value ?? 0,
      region: p.region,
    }));

    it('reproduces byte-identical 2034 & 2047 scenario trajectories and maintains Conservative < Baseline < Optimistic monotonicity', () => {
      const consCfg = getDefaultScenarioConfig('Conservative', 'all-26', 'industrial_manufacturing');
      const baseCfg = getDefaultScenarioConfig('Baseline', 'all-26', 'industrial_manufacturing');
      const optCfg = getDefaultScenarioConfig('Optimistic', 'all-26', 'industrial_manufacturing');

      const cons1 = runInvestmentScenarioModel(consCfg, targets);
      const cons2 = runInvestmentScenarioModel(consCfg, targets);
      expect(JSON.stringify(cons1)).toBe(JSON.stringify(cons2));

      const base = runInvestmentScenarioModel(baseCfg, targets);
      const opt = runInvestmentScenarioModel(optCfg, targets);

      expect(cons1.projection2034.projectedOutputRealCr).toBeLessThan(
        base.projection2034.projectedOutputRealCr
      );
      expect(base.projection2034.projectedOutputRealCr).toBeLessThan(
        opt.projection2034.projectedOutputRealCr
      );
      expect(cons1.projection2047.projectedOutputRealCr).toBeLessThan(
        base.projection2047.projectedOutputRealCr
      );
      expect(base.projection2047.projectedOutputRealCr).toBeLessThan(
        opt.projection2047.projectedOutputRealCr
      );
      expect(base.conditionalDisclaimer).toContain('CONDITIONAL SCENARIO PROJECTION ONLY');
      expect(base.sensitivityAnalysis).toHaveLength(5);
    });

    it('rejects out-of-bounds scenario parameters via Zod schema', () => {
      const bad = ScenarioConfigSchema.safeParse({
        scenarioType: 'Baseline',
        districtId: 'visakhapatnam',
        sectorId: 'industrial_manufacturing',
        investmentAmountCr: -500,
        publicCapitalSharePct: 120,
        privateCapitalSharePct: 50,
        implementationPeriodYears: 25,
        employmentJobsPerCr: 10,
        productivityMultiplier: 1.0,
        baseRealGrowthRatePct: 8,
        policyIncentiveSubsidyPct: 10,
      });
      expect(bad.success).toBe(false);
    });
  });

  describe('6. Coordinated 7-Function Agentic AI Orchestrator & Human Approval Gate', () => {
    const orchestrator = new Ch7AgenticOrchestrator({
      workspaceRoot: WORKSPACE_ROOT,
      store,
      profiles,
      prioritization,
    });

    const allSevenFunctions: Ch7AiWorkflowFunction[] = [
      'official_data_research',
      'data_quality_validation',
      'economic_analysis',
      'district_benchmarking',
      'investment_opportunity_discovery',
      'economic_scenario_analysis',
      'policy_executive_report',
    ];

    it('executes all 7 workflows with citation-audited 5-part epistemology and human approval lifecycle', async () => {
      let firstTaskId = '';
      for (const fn of allSevenFunctions) {
        const task = await orchestrator.executeWorkflowTask({
          workflowFunction: fn,
          query: `Verify ${fn} evidence for Visakhapatnam and Andhra Pradesh 26 districts`,
          districtId: 'visakhapatnam',
          useLiveModel: false,
        });
        if (!firstTaskId) firstTaskId = task.taskId;
        expect(task.status).toBe('AWAITING_HUMAN_APPROVAL');
        expect(task.humanApproval.decision).toBe('PENDING');
        expect(task.groundingAudit.antiFabricationPassed).toBe(true);
        expect(task.groundingAudit.ungroundedTokens).toHaveLength(0);
        expect(task.evidenceReferences.length).toBeGreaterThan(0);
        expect(task.structuredOutput.verifiedFacts.length).toBeGreaterThan(0);
        expect(task.structuredOutput.derivedCalculations.length).toBeGreaterThan(0);
        expect(task.structuredOutput.explicitAssumptions.length).toBeGreaterThan(0);
        expect(task.structuredOutput.interpretations.length).toBeGreaterThan(0);
        expect(task.structuredOutput.recommendations.length).toBeGreaterThan(0);
      }

      const approved = orchestrator.decideTask(
        firstTaskId,
        'APPROVED',
        'Chief Economist',
        'Verified against DES 2023-24 and SHA-256 manifest'
      );
      expect(approved.status).toBe('APPROVED');
      expect(approved.humanApproval.decision).toBe('APPROVED');
      expect(approved.humanApproval.reviewerName).toBe('Chief Economist');
    });
  });

  describe('7. Chapter 7 Express API Integration (Supertest)', () => {
    it('serves /health, /provenance, /overview, /districts, and /districts/:id', async () => {
      const health = await request(app).get('/api/ch7/health');
      expect(health.status).toBe(200);
      expect(health.body.status).toBe('ok');
      expect(health.body.allRawChecksumsValid).toBe(true);
      expect(health.body.districtsCovered).toBe(26);
      expect(health.body.frozenClientReleaseUnchanged).toBe(true);

      const prov = await request(app).get('/api/ch7/provenance');
      expect(prov.status).toBe(200);
      expect(prov.body.rawChecksumAudit).toHaveLength(13);
      expect(prov.body.moduleBindings).toHaveLength(11);

      const overview = await request(app).get('/api/ch7/overview');
      expect(overview.status).toBe(200);
      expect(overview.body.economicComparison2023_24.stateTotalGddpCr).toBe(1422096);

      const allD = await request(app).get('/api/ch7/districts?region=Rayalaseema');
      expect(allD.status).toBe(200);
      expect(allD.body.count).toBe(8);

      const vizag = await request(app).get('/api/ch7/districts/visakhapatnam');
      expect(vizag.status).toBe(200);
      expect(vizag.body.profile.lgdDistrictCode).toBe(520);
      expect(vizag.body.sectorScores).toHaveLength(7);

      const missing = await request(app).get('/api/ch7/districts/not-a-district');
      expect(missing.status).toBe(404);
    });

    it('serves /investment/matrix, /scenarios, /livestock, /gis, /ai/tasks, and provenance exports', async () => {
      const matrix = await request(app).get('/api/ch7/investment/matrix');
      expect(matrix.status).toBe(200);
      expect(matrix.body.districtSectorMatrix).toHaveLength(182);

      const presets = await request(app).get('/api/ch7/scenarios/presets');
      expect(presets.status).toBe(200);
      expect(presets.body.baseline.projection2047.projectedOutputRealCr).toBeGreaterThan(
        presets.body.conservative.projection2047.projectedOutputRealCr
      );

      const validSim = await request(app)
        .post('/api/ch7/scenarios/simulate')
        .send(getDefaultScenarioConfig('Optimistic', 'visakhapatnam', 'ports_logistics_infra'));
      expect(validSim.status).toBe(200);
      expect(validSim.body.targetName).toContain('Visakhapatnam');

      const badSim = await request(app)
        .post('/api/ch7/scenarios/simulate')
        .send({ scenarioType: 'Invalid' });
      expect(badSim.status).toBe(400);

      const live = await request(app).get('/api/ch7/livestock');
      expect(live.status).toBe(200);
      expect(live.body.original13District2019).toHaveLength(13);

      const gisRes = await request(app).get('/api/ch7/gis');
      expect(gisRes.status).toBe(200);
      expect(gisRes.body.mandalVersioningComparison.missingPolygonsVsActiveLgd).toBe(18);

      const geojson = await request(app).get('/api/ch7/gis/geojson/26-districts');
      expect(geojson.status).toBe(200);
      expect(geojson.body.type).toBe('FeatureCollection');
      expect(geojson.body.features).toHaveLength(26);

      const aiCreate = await request(app).post('/api/ch7/ai/tasks').send({
        workflowFunction: 'investment_opportunity_discovery',
        query: 'Summarize top coastal industrial corridors and FRBM constraints',
        districtId: 'visakhapatnam',
        useLiveModel: false,
      });
      expect(aiCreate.status).toBe(201);
      expect(aiCreate.body.status).toBe('AWAITING_HUMAN_APPROVAL');

      const aiApprove = await request(app)
        .post(`/api/ch7/ai/tasks/${aiCreate.body.taskId}/decision`)
        .send({ decision: 'APPROVED', reviewerName: 'Director Planning' });
      expect(aiApprove.status).toBe(200);
      expect(aiApprove.body.status).toBe('APPROVED');

      const csvRes = await request(app).get('/api/ch7/export/csv');
      expect(csvRes.status).toBe(200);
      expect(csvRes.text).toContain('UNAVAILABLE_OFFICIAL_DATA');
      expect(csvRes.text).toContain('Visakhapatnam');

      const mdRes = await request(app).get('/api/ch7/export/markdown');
      expect(mdRes.status).toBe(200);
      expect(mdRes.text).toContain('VIJAYAAP Chapter 7');

      const jsonRes = await request(app).get('/api/ch7/export/json');
      expect(jsonRes.status).toBe(200);
      expect(jsonRes.body.districts).toHaveLength(26);

      const badExport = await request(app).get('/api/ch7/export/xml');
      expect(badExport.status).toBe(400);
    });
  });
});
