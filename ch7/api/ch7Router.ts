import express from 'express';
import { z } from 'zod';
import { loadCh7IntegratedDataStore } from '../core/dataIntegrationLayer';
import {
  CreateAiTaskSchema,
  HumanApprovalDecisionSchema,
  ScenarioConfigSchema,
} from '../core/types';
import { buildAll26DistrictProfiles } from '../engines/districtIntelligenceEngine';
import { buildInvestmentPrioritization } from '../engines/investmentPrioritizationEngine';
import {
  buildGisSpatialIntelligence,
  buildLivestockHistoricalIntelligence,
} from '../engines/livestockAndGisEngine';
import {
  getDefaultScenarioConfig,
  runInvestmentScenarioModel,
} from '../engines/scenarioModellingEngine';
import {
  AiWorkflowTimeoutError,
  Ch7AgenticOrchestrator,
  HumanApprovalConflictError,
} from '../ai/orchestrator';

export interface Ch7RouterOptions {
  aiTimeoutMs?: number;
}

export interface Ch7ServiceContext {
  workspaceRoot: string;
  store: ReturnType<typeof loadCh7IntegratedDataStore>;
  profiles: ReturnType<typeof buildAll26DistrictProfiles>;
  prioritization: ReturnType<typeof buildInvestmentPrioritization>;
  livestock: ReturnType<typeof buildLivestockHistoricalIntelligence>;
  gis: ReturnType<typeof buildGisSpatialIntelligence>;
  orchestrator: Ch7AgenticOrchestrator;
}

export function createCh7ServiceContext(
  workspaceRoot: string = process.cwd(),
  options?: Ch7RouterOptions
): Ch7ServiceContext {
  const store = loadCh7IntegratedDataStore(workspaceRoot);
  const profiles = buildAll26DistrictProfiles(store);
  const prioritization = buildInvestmentPrioritization(store, profiles);
  const livestock = buildLivestockHistoricalIntelligence(store);
  const gis = buildGisSpatialIntelligence(store, profiles, prioritization.priorityCorridors);
  const orchestrator = new Ch7AgenticOrchestrator({
    workspaceRoot,
    store,
    profiles,
    prioritization,
    aiTimeoutMs: options?.aiTimeoutMs,
  });

  return {
    workspaceRoot,
    store,
    profiles,
    prioritization,
    livestock,
    gis,
    orchestrator,
  };
}

function escapeCsv(val: unknown): string {
  const s = val === null || val === undefined ? 'UNAVAILABLE_OFFICIAL_DATA' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function createCh7Router(
  workspaceRoot: string = process.cwd(),
  options?: Ch7RouterOptions
): {
  router: express.Router;
  context: Ch7ServiceContext;
} {
  const ctx = createCh7ServiceContext(workspaceRoot, options);
  const router = express.Router();

  // 1. Health & Integrity Endpoint
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      release: 'VIJAYAAP-Chapter-7-Enhancement-1.0',
      frozenClientReleaseUnchanged: true,
      snapshotVersion: ctx.store.manifest.snapshotVersion,
      allRawChecksumsValid: ctx.store.allRawChecksumsValid,
      rawDatasetsVerified: ctx.store.rawChecksumAudit.length,
      districtsCovered: ctx.profiles.length,
      overallQualityScore: ctx.store.manifest.overallQualityScore,
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Centralized Dataset Provenance & 11-Module Binding Register
  router.get('/provenance', (_req, res) => {
    res.json({
      snapshotVersion: ctx.store.manifest.snapshotVersion,
      generatedAt: ctx.store.manifest.generatedAt,
      allRawChecksumsValid: ctx.store.allRawChecksumsValid,
      rawChecksumAudit: ctx.store.rawChecksumAudit,
      officialSources: ctx.store.officialSources,
      qualityScorecards: ctx.store.qualityScorecards,
      moduleBindings: ctx.store.moduleBindings,
      sectoralDomains10: ctx.store.sectoralDomains10,
    });
  });

  // 3. Executive State Economic Intelligence Overview
  router.get('/overview', (_req, res) => {
    res.json({
      release: 'VIJAYAAP-Chapter-7-Enhancement-1.0',
      economicComparison2023_24: ctx.store.advancedIntelligence.economicComparison2023_24,
      stateVerified2024_25Fae:
        ctx.store.advancedIntelligence.sectoralSpecialization.stateVerified2024_25Fae,
      fiscalSustainability: ctx.store.advancedIntelligence.fiscalSustainability,
      stateFiscalHeadline: ctx.store.stateFiscalHeadline,
      stateRevenueHeads: ctx.store.stateRevenueHeads,
      stateSectoralAllocations: ctx.store.stateSectoralAllocations,
      vision2047StateScenarios:
        ctx.store.advancedIntelligence.forecastScenarios2031AndVision2047.stateVision2047Scenarios,
      sectoralDomains10: ctx.store.sectoralDomains10,
      moduleBindings: ctx.store.moduleBindings,
      overallQualityScore: ctx.store.manifest.overallQualityScore,
    });
  });

  // 4. All 26 District Profiles (with optional region / tier / search query filtering)
  const DistrictQuerySchema = z.object({
    region: z.enum(['North Andhra', 'Coastal Andhra', 'Rayalaseema']).optional(),
    search: z.string().max(80).optional(),
  });

  router.get('/districts', (req, res) => {
    const parsed = DistrictQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query parameters', details: parsed.error.flatten() });
      return;
    }
    let list = ctx.profiles;
    if (parsed.data.region) {
      list = list.filter((d) => d.region === parsed.data.region);
    }
    if (parsed.data.search) {
      const q = parsed.data.search.toLowerCase().trim();
      list = list.filter(
        (d) =>
          d.districtName.toLowerCase().includes(q) ||
          d.districtId.includes(q) ||
          String(d.lgdDistrictCode) === q
      );
    }
    res.json({
      count: list.length,
      totalCanonicalDistricts: ctx.profiles.length,
      districts: list,
    });
  });

  router.get('/districts/:districtId', (req, res) => {
    const districtId = String(req.params.districtId ?? '').trim().toLowerCase();
    if (!/^[a-z0-9-]{2,64}$/.test(districtId)) {
      res.status(400).json({ error: 'Invalid district identifier format' });
      return;
    }
    const profile = ctx.profiles.find((p) => p.districtId === districtId);
    if (!profile) {
      res.status(404).json({ error: 'District not found' });
      return;
    }
    const investmentScore = ctx.prioritization.districtRankings.find(
      (r) => r.districtId === districtId
    );
    const sectorScores = ctx.prioritization.districtSectorMatrix.filter(
      (c) => c.districtId === districtId
    );
    res.json({
      profile,
      investmentScore,
      sectorScores,
    });
  });

  // 5. District Investment Prioritization Engine & 26x7 Matrix
  router.get('/investment/matrix', (_req, res) => {
    res.json(ctx.prioritization);
  });

  // 6. Configurable Investment Scenario Modelling (2034 & 2047)
  router.get('/scenarios/presets', (_req, res) => {
    const targets = ctx.profiles.map((p) => ({
      districtId: p.districtId,
      districtName: p.districtName,
      base2023_24GddpCr: p.gddp2023_24Cr.value ?? 0,
      region: p.region,
    }));
    res.json({
      conservative: runInvestmentScenarioModel(getDefaultScenarioConfig('Conservative'), targets),
      baseline: runInvestmentScenarioModel(getDefaultScenarioConfig('Baseline'), targets),
      optimistic: runInvestmentScenarioModel(getDefaultScenarioConfig('Optimistic'), targets),
    });
  });

  router.post('/scenarios/simulate', (req, res) => {
    const parsed = ScenarioConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid scenario configuration payload',
        details: parsed.error.flatten(),
      });
      return;
    }
    const targets = ctx.profiles.map((p) => ({
      districtId: p.districtId,
      districtName: p.districtName,
      base2023_24GddpCr: p.gddp2023_24Cr.value ?? 0,
      region: p.region,
    }));
    try {
      const result = runInvestmentScenarioModel(parsed.data, targets);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Simulation failed' });
    }
  });

  // 7. Historical 13-District Livestock Intelligence & Non-Fabricated 26-District Crosswalk
  router.get('/livestock', (_req, res) => {
    res.json(ctx.livestock);
  });

  // 8. GIS & Spatial Economic Intelligence
  router.get('/gis', (_req, res) => {
    res.json(ctx.gis);
  });

  router.get('/gis/geojson/26-districts', (_req, res) => {
    res.json({
      type: 'FeatureCollection',
      crs: ctx.gis.crs,
      bbox: ctx.gis.mapBoundingBox,
      provenanceSha256: ctx.store.datasetShaMap['ch6_ap_26_districts_dissolved'],
      features: ctx.gis.simplified26DistrictGeometries.map((f) => ({
        type: 'Feature',
        properties: {
          districtId: f.districtId,
          districtName: f.districtName,
          lgdDistrictCode: f.lgdDistrictCode,
          region: f.region,
          computedAreaSqKm: f.computedAreaSqKm,
          centroidLngLat: f.centroidLngLat,
        },
        geometry: {
          type: f.rings.length === 1 ? 'Polygon' : 'MultiPolygon',
          coordinates: f.rings.length === 1 ? [f.rings[0]] : f.rings.map((r) => [r]),
        },
      })),
    });
  });

  // 9. Coordinated 7-Function Agentic AI Orchestrator with Human Approval
  router.get('/ai/tasks', (_req, res) => {
    res.json({
      count: ctx.orchestrator.listTasks().length,
      tasks: ctx.orchestrator.listTasks(),
    });
  });

  router.post('/ai/tasks', async (req, res) => {
    const parsed = CreateAiTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid AI task request', details: parsed.error.flatten() });
      return;
    }
    try {
      const task = await ctx.orchestrator.executeWorkflowTask(parsed.data);
      res.status(201).json(task);
    } catch (err) {
      if (err instanceof AiWorkflowTimeoutError) {
        res.status(504).json({ error: 'AI workflow timed out while awaiting response' });
        return;
      }
      res.status(500).json({
        error: 'Agentic AI workflow execution failed',
      });
    }
  });

  router.post('/ai/tasks/:taskId/decision', (req, res) => {
    const taskId = String(req.params.taskId ?? '').trim();
    if (!/^[A-Za-z0-9-]{4,48}$/.test(taskId)) {
      res.status(400).json({ error: 'Invalid task identifier format' });
      return;
    }
    const parsed = HumanApprovalDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid approval decision', details: parsed.error.flatten() });
      return;
    }
    try {
      const updated = ctx.orchestrator.decideTask(
        taskId,
        parsed.data.decision,
        parsed.data.reviewerName,
        parsed.data.reviewerNote
      );
      res.json(updated);
    } catch (err) {
      if (err instanceof HumanApprovalConflictError) {
        res.status(409).json({ error: err.message });
        return;
      }
      res.status(404).json({ error: 'AI task not found' });
    }
  });

  // 10. Provenance-Tagged Executive Exports (CSV, JSON, Markdown)
  router.get('/export/:format', (req, res) => {
    const format = String(req.params.format ?? '').toLowerCase();
    const gddpSha = (ctx.store.datasetShaMap['ch6_districts_26_gddp_2023_24'] ?? '').slice(0, 16);

    if (format === 'csv') {
      const headers = [
        'District_Name',
        'LGD_Code',
        'Region',
        'DES_2023_24_GDDP_Cr',
        'DES_2023_24_PCI_INR',
        'State_Share_Pct',
        'Geodesic_Area_SqKm',
        'Economic_Density_Cr_SqKm',
        'Gazette_Mandals_2022',
        'Active_LGD_Mandals',
        'LGD_Villages',
        'Heuristic_Priority_Index_Not_Official_Ranking',
        'Risk_Adjusted_Index',
        'District_2019_Livestock_Actual',
        'District_Audited_CFMS_Capex_Cr',
        'Baseline_2034_Conditional_Cr',
        'Baseline_2047_Conditional_Cr',
        'Provenance_SHA256_Prefix',
      ];
      const rankById = new Map(ctx.prioritization.districtRankings.map((r) => [r.districtId, r]));
      const rows = ctx.profiles.map((p) => {
        const r = rankById.get(p.districtId);
        return [
          p.districtName,
          p.lgdDistrictCode,
          p.region,
          p.gddp2023_24Cr.value,
          p.perCapitaGdp2023_24Rs.value,
          p.stateSharePct.value,
          p.geoAreaSqKm.value,
          p.economicDensityCrPerSqKm.value,
          p.gazetteMandals2022,
          p.lgdActiveMandals,
          p.lgdVillagesCount,
          r?.districtInvestmentPriorityIndex ?? '',
          r?.riskAdjustedScore ?? '',
          p.livestock.district26Actual2019.value,
          p.fiscal.districtAuditedCapexCr.value,
          p.conditionalForecasts.baseline2034RealCr,
          p.conditionalForecasts.baseline2047RealCr,
          gddpSha,
        ]
          .map(escapeCsv)
          .join(',');
      });
      const csv = [
        `# VIJAYAAP Chapter 7 Verified 26-District Export | Snapshot ${ctx.store.manifest.snapshotVersion} | DES GDDP SHA-256 ${gddpSha}`,
        `# LIMITATIONS: Heuristic Priority Index is NOT an official govt ranking. 26-district livestock & CFMS fiscal ledgers remain UNAVAILABLE_OFFICIAL_DATA. 2034/2047 figures are conditional scenarios.`,
        headers.join(','),
        ...rows,
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="vijayaap_ch7_26_districts.csv"');
      res.send(csv);
      return;
    }

    if (format === 'markdown') {
      const econ = ctx.store.advancedIntelligence.economicComparison2023_24;
      const md = [
        `# VIJAYAAP Chapter 7 — Executive Decision-Support Brief`,
        ``,
        `- **Snapshot Version:** \`${ctx.store.manifest.snapshotVersion}\` | **Composite Quality:** \`${ctx.store.manifest.overallQualityScore}/100\``,
        `- **Verified FY 2023–24 26-District Total GDDP:** ₹${econ.stateTotalGddpCr.toLocaleString('en-IN')} Cr | **State Avg PCI:** ₹${econ.stateAvgPerCapitaRs.toLocaleString('en-IN')} (vs India ₹${econ.indiaPerCapita2023_24Rs.toLocaleString('en-IN')})`,
        `- **Spatial Disparity:** Top-5 Share \`${econ.top5DistrictSharePct}%\` vs Bottom-5 \`${econ.bottom5DistrictSharePct}%\` | PCI Max/Min \`${econ.pciMaxToMinRatio}x\` | Gini \`${econ.districtPciGini}\``,
        `- **Strict Provenance & Limitations:** 26-district 2019 livestock counts and district CFMS treasury disbursements are \`UNAVAILABLE_OFFICIAL_DATA\` (never fabricated). Heuristic Investment Priority Index scores are decision-support aids, not official government rankings. 2034 & 2047 figures are conditional scenario projections.`,
        ``,
        `## Top 5 Districts (Heuristic Decision-Support Priority Index)`,
        ...ctx.prioritization.districtRankings
          .slice(0, 5)
          .map(
            (r) =>
              `${r.priorityRank}. **${r.districtName}** (${r.region}): Index **${r.districtInvestmentPriorityIndex}/100** (Risk-Adjusted ${r.riskAdjustedScore}) — ${r.priorityBand}`
          ),
      ].join('\n');
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="vijayaap_ch7_executive_brief.md"');
      res.send(md);
      return;
    }

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="vijayaap_ch7_verified_package.json"');
      res.json({
        exportedAt: new Date().toISOString(),
        snapshotVersion: ctx.store.manifest.snapshotVersion,
        limitations: [
          'Heuristic Investment Priority Index is NOT an official Government of AP ranking.',
          '26-district historical livestock counts and district CFMS fiscal accounts remain null (UNAVAILABLE_OFFICIAL_DATA).',
          '2034 and 2047 projections are conditional illustrative scenarios, not guaranteed forecasts.',
        ],
        districts: ctx.profiles,
        prioritizationSummary: {
          districtRankings: ctx.prioritization.districtRankings,
          sectorRankings: ctx.prioritization.sectorRankings,
          priorityCorridors: ctx.prioritization.priorityCorridors,
        },
      });
      return;
    }

    res.status(400).json({ error: 'Unsupported export format. Allowed: csv, json, markdown' });
  });

  return { router, context: ctx };
}
