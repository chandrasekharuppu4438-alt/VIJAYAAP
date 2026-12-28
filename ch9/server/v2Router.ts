import express from 'express';
import {
  CreateAiTaskSchema,
  HumanApprovalDecisionSchema,
  ScenarioConfigSchema,
} from '../../ch7/core/types.ts';
import {
  AiWorkflowTimeoutError,
  detectPromptInjection,
  HumanApprovalConflictError,
} from '../../ch7/ai/orchestrator.ts';
import {
  UNIFIED_CONTRACT_VERSION,
  UNIFIED_RELEASE_ID,
  UnifiedDistrictIdParamSchema,
  UnifiedDistrictQuerySchema,
  UnifiedExportFormatSchema,
  UnifiedTaskIdParamSchema,
  wrapUnifiedResponse,
} from '../contracts/unifiedContracts.ts';
import {
  createUnifiedAnalyticsContext,
  type UnifiedAnalyticsContext,
} from '../services/unifiedAnalyticsService.ts';
import {
  createOptionalPrincipalMiddleware,
  createRoleGuard,
  FIREBASE_PROJECT_ID,
  type AuthenticatedRequest,
  type FirebaseTokenVerifier,
} from './authAdapter.ts';

export interface UnifiedV2RouterOptions {
  workspaceRoot?: string;
  aiTimeoutMs?: number;
  tokenVerifier?: FirebaseTokenVerifier;
}

export interface GovernanceAuditEntry {
  timestamp: string;
  action: 'AI_TASK_EXECUTED' | 'AI_TASK_DECISION';
  actorUid: string;
  actorEmail: string;
  actorRole: 'admin' | 'analyst';
  targetId: string;
  detail: string;
}

function escapeCsv(val: unknown): string {
  const s = val === null || val === undefined ? 'UNAVAILABLE_OFFICIAL_DATA' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function createUnifiedV2Router(options: UnifiedV2RouterOptions = {}): {
  router: express.Router;
  context: UnifiedAnalyticsContext;
  auditLog: GovernanceAuditEntry[];
} {
  const workspaceRoot = options.workspaceRoot ?? process.cwd();
  const ctx = createUnifiedAnalyticsContext(workspaceRoot, {
    aiTimeoutMs: options.aiTimeoutMs,
  });
  const router = express.Router();
  const auditLog: GovernanceAuditEntry[] = [];
  const snapshotVersion = ctx.dataService.store.manifest.snapshotVersion;

  const optionalAuth = createOptionalPrincipalMiddleware(options.tokenVerifier);
  const requireAnalystOrAdmin = createRoleGuard(['analyst', 'admin'], options.tokenVerifier);
  const requireAdmin = createRoleGuard(['admin'], options.tokenVerifier);

  router.use(optionalAuth);

  // 1. Unified Health & Integrity Readiness
  router.get('/health', (_req, res) => {
    const rawAudit = ctx.dataService.verifyAll13RawDatasets();
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        ['OFFICIAL_OBSERVATION', 'DERIVED_CALCULATION'],
        {
          status: 'ok',
          releaseId: UNIFIED_RELEASE_ID,
          contractVersion: UNIFIED_CONTRACT_VERSION,
          firebaseProjectId: FIREBASE_PROJECT_ID,
          frozenClientReleasePreserved: true,
          originalWorkspacesPreserved: 12,
          integratedEnhancementViews: 7,
          snapshotVersion: rawAudit.snapshotVersion,
          rawManifestEntriesVerified: rawAudit.totalEntriesChecked,
          uniquePhysicalRawFiles: rawAudit.uniquePhysicalFiles,
          allRawChecksumsValid: rawAudit.allVerified,
          districtsCovered: ctx.profiles26.length,
          overallQualityScore: ctx.dataService.store.manifest.overallQualityScore,
        },
        [
          'Original Chapters 1–5 release remains unchanged; this endpoint serves the isolated Chapter 9 unified release candidate.',
        ]
      )
    );
  });

  // 2. Chapter 6 Official Data Provenance, Live SHA-256 Verification & Quality Scorecards
  router.get('/provenance', (_req, res) => {
    const liveChecksumReport = ctx.dataService.verifyAll13RawDatasets();
    const registry = ctx.dataService.getDataQualityAndProvenanceRegistry();
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        ['OFFICIAL_OBSERVATION', 'DERIVED_CALCULATION', 'UNAVAILABLE_OFFICIAL_DATA'],
        {
          ...registry,
          liveChecksumReport,
        },
        [
          'All 13 raw dataset manifest entries are verified directly against ch6/data/raw/* without raw file duplication.',
        ]
      )
    );
  });

  // 3. Unified State Overview (Official FY 2023–24 DES + PRS Fiscal + Vision 2047)
  router.get('/overview', (_req, res) => {
    const store = ctx.dataService.store;
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        [
          'OFFICIAL_OBSERVATION',
          'DERIVED_CALCULATION',
          'CONDITIONAL_PROJECTION',
          'UNAVAILABLE_OFFICIAL_DATA',
        ],
        {
          economicComparison2023_24: store.advancedIntelligence.economicComparison2023_24,
          stateVerified2024_25Fae:
            store.advancedIntelligence.sectoralSpecialization.stateVerified2024_25Fae,
          fiscalSustainability: store.advancedIntelligence.fiscalSustainability,
          stateFiscalHeadline: store.stateFiscalHeadline,
          stateRevenueHeads: store.stateRevenueHeads,
          stateSectoralAllocations: store.stateSectoralAllocations,
          vision2047StateScenarios:
            store.advancedIntelligence.forecastScenarios2031AndVision2047.stateVision2047Scenarios,
          sectoralDomains10: store.sectoralDomains10,
          moduleBindings: store.moduleBindings,
          overallQualityScore: store.manifest.overallQualityScore,
        },
        [
          'FY 2023–24 GDDP figures are official DES observations; 2034/2047 trajectories are conditional scenarios, not guaranteed forecasts.',
        ]
      )
    );
  });

  // 4. Unified 26-District Directory (Strictly Separating Official FY 2023–24 vs Calibrated 2024–25)
  router.get('/districts', (req, res) => {
    const parsed = UnifiedDistrictQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid district query parameters.',
        details: parsed.error.flatten(),
      });
      return;
    }
    const records = ctx.dataService.getUnifiedDistrictRecords(parsed.data);
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        [
          'OFFICIAL_OBSERVATION',
          'DERIVED_CALCULATION',
          'MODEL_ESTIMATE',
          'CONDITIONAL_PROJECTION',
          'UNAVAILABLE_OFFICIAL_DATA',
        ],
        {
          count: records.length,
          totalCanonicalDistricts: 26,
          districts: records,
        },
        [
          'Official FY 2023–24 DES observations and Chapters 1–5 2024–25 calibrated baseline figures are kept in separate structured fields.',
        ]
      )
    );
  });

  router.get('/districts/:districtId', (req, res) => {
    const parsedId = UnifiedDistrictIdParamSchema.safeParse(req.params.districtId);
    if (!parsedId.success) {
      res.status(400).json({ error: 'Invalid canonical district identifier format.' });
      return;
    }
    const unified = ctx.dataService.getUnifiedDistrictById(parsedId.data);
    const ch7Profile = ctx.profiles26.find((p) => p.districtId === parsedId.data);
    if (!unified || !ch7Profile) {
      res.status(404).json({ error: 'District not found.' });
      return;
    }
    const investmentScore = ctx.prioritization.districtRankings.find(
      (r) => r.districtId === parsedId.data
    );
    const sectorScores = ctx.prioritization.districtSectorMatrix.filter(
      (c) => c.districtId === parsedId.data
    );
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        [
          'OFFICIAL_OBSERVATION',
          'DERIVED_CALCULATION',
          'MODEL_ESTIMATE',
          'CONDITIONAL_PROJECTION',
          'UNAVAILABLE_OFFICIAL_DATA',
        ],
        {
          unified,
          profile: ch7Profile,
          investmentScore,
          sectorScores,
        },
        [
          'Heuristic Investment Priority Index is an analytical decision-support model, not an official Government of Andhra Pradesh ranking.',
        ]
      )
    );
  });

  // 5. Investment Prioritization & 26x7 District-Sector Matrix
  router.get('/investment/matrix', (_req, res) => {
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        ['OFFICIAL_OBSERVATION', 'MODEL_ESTIMATE', 'DERIVED_CALCULATION'],
        ctx.prioritization,
        [
          'Investment Priority Index and 26x7 sector suitability scores are transparent heuristic decision-support models, not statutory rankings.',
        ]
      )
    );
  });

  // 6. Configurable Scenario Engine (2034 & 2047)
  router.get('/scenarios/presets', (_req, res) => {
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        ['OFFICIAL_OBSERVATION', 'CONDITIONAL_PROJECTION', 'ILLUSTRATIVE_ASSUMPTION'],
        ctx.getScenarioPresets(),
        [
          'Conservative, Baseline, and Optimistic trajectories are conditional parametric scenarios (t=10 for 2034; t=23 for 2047), not guaranteed forecasts.',
        ]
      )
    );
  });

  router.post('/scenarios/simulate', (req, res) => {
    const parsed = ScenarioConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid scenario configuration payload.',
        details: parsed.error.flatten(),
      });
      return;
    }
    try {
      const result = ctx.simulateScenario(parsed.data);
      res.json(
        wrapUnifiedResponse(
          snapshotVersion,
          ['OFFICIAL_OBSERVATION', 'CONDITIONAL_PROJECTION', 'ILLUSTRATIVE_ASSUMPTION'],
          result,
          [result.conditionalDisclaimer]
        )
      );
    } catch {
      res.status(400).json({ error: 'Unable to evaluate scenario parameters.' });
    }
  });

  // 7. Historical 13-District Livestock Harmonization (Anti-Fabrication Preserved)
  router.get('/livestock', (_req, res) => {
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        ['OFFICIAL_OBSERVATION', 'UNAVAILABLE_OFFICIAL_DATA'],
        ctx.livestock,
        [
          '20th Livestock Census (2019) total of 33,968,690 is preserved strictly on 13-district historical geography; 26-district disaggregation remains UNAVAILABLE_OFFICIAL_DATA.',
        ]
      )
    );
  });

  // 8. State Fiscal Intelligence & District Availability Disclosure
  router.get('/fiscal', (_req, res) => {
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        ['OFFICIAL_OBSERVATION', 'DERIVED_CALCULATION', 'UNAVAILABLE_OFFICIAL_DATA'],
        ctx.dataService.getStateFiscalSummary(),
        [
          'State fiscal accounts are sourced from PRS AP Budget Analyses (FY 2022–26); district-level CFMS revenue/capex remain UNAVAILABLE_OFFICIAL_DATA.',
        ]
      )
    );
  });

  // 9. GIS & Spatial Intelligence (26 Dissolved EPSG:4326 MultiPolygons + 679/688 Mandal Reference)
  router.get('/gis', (_req, res) => {
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        ['OFFICIAL_OBSERVATION', 'DERIVED_CALCULATION', 'UNAVAILABLE_OFFICIAL_DATA'],
        ctx.gis,
        [
          'Village-level boundary polygons for 17,954 LGD villages are UNAVAILABLE_OFFICIAL_DATA (villageBoundaryGeometryAvailable: false) and are never fabricated.',
        ]
      )
    );
  });

  router.get('/gis/geojson/26-districts', (_req, res) => {
    res.json({
      type: 'FeatureCollection',
      contractVersion: UNIFIED_CONTRACT_VERSION,
      crs: ctx.gis.crs,
      bbox: ctx.gis.mapBoundingBox,
      provenanceSha256: ctx.dataService.store.datasetShaMap['ch6_ap_26_districts_dissolved'],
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

  // 10. Coordinated 7-Function Agentic AI Orchestrator with Firebase Auth + Admin RBAC Approval
  router.get('/ai/tasks', (_req, res) => {
    const tasks = ctx.orchestrator.listTasks();
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        ['OFFICIAL_OBSERVATION', 'DERIVED_CALCULATION', 'MODEL_ESTIMATE'],
        {
          count: tasks.length,
          tasks,
        },
        [
          'Consequential AI recommendations require verified Firebase Admin human approval before institutional use.',
        ]
      )
    );
  });

  router.post('/ai/tasks', requireAnalystOrAdmin, async (req: AuthenticatedRequest, res) => {
    const parsed = CreateAiTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid Agentic AI task request payload.',
        details: parsed.error.flatten(),
      });
      return;
    }
    const injectionHits = detectPromptInjection(parsed.data.query);
    if (injectionHits.length > 0) {
      res.status(400).json({
        error: 'Request rejected by AI safety and anti-fabrication guardrails.',
        reasons: injectionHits,
      });
      return;
    }
    try {
      const task = await ctx.orchestrator.executeWorkflowTask(parsed.data);
      const actor = req.principal!;
      auditLog.unshift({
        timestamp: new Date().toISOString(),
        action: 'AI_TASK_EXECUTED',
        actorUid: actor.uid,
        actorEmail: actor.email,
        actorRole: actor.role,
        targetId: task.taskId,
        detail: `Workflow ${task.workflowFunction} (${task.executionMode}; grounded ${task.groundingAudit.groundedCount}/${task.groundingAudit.totalNumericClaimsChecked})`,
      });
      res.status(201).json(
        wrapUnifiedResponse(
          snapshotVersion,
          ['OFFICIAL_OBSERVATION', 'DERIVED_CALCULATION', 'MODEL_ESTIMATE'],
          task,
          [
            'Task enters AWAITING_HUMAN_APPROVAL; verified Admin sign-off is required to finalize governance status.',
          ]
        )
      );
    } catch (err) {
      if (err instanceof AiWorkflowTimeoutError) {
        res.status(504).json({ error: 'AI workflow timed out while awaiting response.' });
        return;
      }
      if (err instanceof Error && err.message.toLowerCase().includes('unsafe')) {
        res.status(400).json({ error: 'Request rejected by AI safety and anti-fabrication guardrails.' });
        return;
      }
      res.status(500).json({ error: 'Agentic AI workflow execution failed.' });
    }
  });

  // Strictly Admin-Only Human Approval Finalization
  router.post(
    '/ai/tasks/:taskId/decision',
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      const parsedTaskId = UnifiedTaskIdParamSchema.safeParse(req.params.taskId);
      if (!parsedTaskId.success) {
        res.status(400).json({ error: 'Invalid AI task identifier format.' });
        return;
      }
      const parsedBody = HumanApprovalDecisionSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          error: 'Invalid approval decision payload.',
          details: parsedBody.error.flatten(),
        });
        return;
      }
      try {
        const actor = req.principal!;
        const reviewerIdentity = `${parsedBody.data.reviewerName} (${actor.email})`;
        const updated = ctx.orchestrator.decideTask(
          parsedTaskId.data,
          parsedBody.data.decision,
          reviewerIdentity,
          parsedBody.data.reviewerNote
        );
        auditLog.unshift({
          timestamp: new Date().toISOString(),
          action: 'AI_TASK_DECISION',
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          targetId: updated.taskId,
          detail: `Decision=${updated.humanApproval.decision} by ${actor.email}`,
        });
        res.json(
          wrapUnifiedResponse(
            snapshotVersion,
            ['OFFICIAL_OBSERVATION', 'MODEL_ESTIMATE'],
            updated,
            ['Finalized human governance decisions are immutable to preserve audit integrity.']
          )
        );
      } catch (err) {
        if (err instanceof HumanApprovalConflictError) {
          res.status(409).json({ error: err.message });
          return;
        }
        res.status(404).json({ error: 'AI task not found.' });
      }
    }
  );

  // Admin-Only Governance Audit Trail
  router.get('/admin/governance', requireAdmin, (req: AuthenticatedRequest, res) => {
    const actor = req.principal!;
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        ['OFFICIAL_OBSERVATION'],
        {
          verifiedAdminEmail: actor.email,
          firebaseProjectId: FIREBASE_PROJECT_ID,
          totalAuditEvents: auditLog.length,
          recentEvents: auditLog.slice(0, 50),
        },
        ['Access restricted strictly to verified VIJAYAAP Firebase Admin principals.']
      )
    );
  });

  // 11. Provenance-Tagged Unified Exports (CSV, Markdown, JSON)
  router.get('/export/:format', (req, res) => {
    const parsedFormat = UnifiedExportFormatSchema.safeParse(
      String(req.params.format ?? '').toLowerCase()
    );
    if (!parsedFormat.success) {
      res.status(400).json({ error: 'Unsupported export format. Allowed: csv, json, markdown.' });
      return;
    }
    const format = parsedFormat.data;
    const gddpSha = (
      ctx.dataService.store.datasetShaMap['ch6_districts_26_gddp_2023_24'] ?? ''
    ).slice(0, 16);

    if (format === 'csv') {
      const headers = [
        'District_ID',
        'Legacy_Code',
        'LGD_Code',
        'District_Name',
        'Region',
        'Official_FY23_24_GDDP_Cr',
        'Official_FY23_24_PCI_INR',
        'Calibrated_FY24_25_Baseline_GDDP_Cr',
        'Calibrated_DEI_Score',
        'Heuristic_Priority_Index_Not_Official',
        'Gazette_Mandals_2022',
        'Active_LGD_Mandals',
        'LGD_Villages',
        'District_2019_Livestock_Actual',
        'District_Audited_CFMS_Capex_Cr',
        'Conditional_Baseline_2034_Cr',
        'Conditional_Baseline_2047_Cr',
        'Provenance_SHA256_Prefix',
      ];
      const unified = ctx.dataService.getUnifiedDistrictRecords();
      const rows = unified.map((u) =>
        [
          u.identity.districtId,
          u.identity.legacyCode,
          u.identity.lgdDistrictCode,
          u.identity.districtName,
          u.identity.region,
          u.officialEconomics2023_24.gddpCr.value,
          u.officialEconomics2023_24.perCapitaIncomeRs.value,
          u.calibratedBaseline2024_25.gddpCurrentCr,
          u.calibratedBaseline2024_25.deiScore,
          u.investmentPriority.priorityIndex,
          u.identity.currentGeography.gazetteMandals2022,
          u.identity.currentGeography.lgdActiveMandals,
          u.identity.currentGeography.lgdVillagesCount,
          u.livestockStatus.district26Actual2019.value,
          u.fiscalStatus.districtAuditedCapexCr.value,
          u.conditionalProjections.baseline2034RealCr,
          u.conditionalProjections.baseline2047RealCr,
          gddpSha,
        ]
          .map(escapeCsv)
          .join(',')
      );
      const csv = [
        `# ${UNIFIED_RELEASE_ID} | Contract ${UNIFIED_CONTRACT_VERSION} | Snapshot ${snapshotVersion} | DES GDDP SHA-256 ${gddpSha}`,
        `# EPISTEMIC SEPARATION: Official FY23-24 DES observations and Calibrated FY24-25 baseline are kept in distinct columns. 26-district livestock & CFMS capex remain UNAVAILABLE_OFFICIAL_DATA.`,
        headers.join(','),
        ...rows,
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="vijayaap_unified_rc9_26_districts.csv"'
      );
      res.send(csv);
      return;
    }

    if (format === 'markdown') {
      const econ = ctx.dataService.store.advancedIntelligence.economicComparison2023_24;
      const md = [
        `# VIJAYAAP Unified Enterprise Release Candidate (${UNIFIED_RELEASE_ID}) — Executive Brief`,
        ``,
        `- **Contract Version:** \`${UNIFIED_CONTRACT_VERSION}\` | **Snapshot:** \`${snapshotVersion}\` | **Quality:** \`${ctx.dataService.store.manifest.overallQualityScore}/100\``,
        `- **Verified Official FY 2023–24 26-District Total GDDP:** ₹${econ.stateTotalGddpCr.toLocaleString('en-IN')} Cr | **Weighted PCI:** ₹${econ.stateAvgPerCapitaRs.toLocaleString('en-IN')}`,
        `- **Disparity Metrics:** Top-5 Share \`${econ.top5DistrictSharePct}%\` vs Bottom-5 \`${econ.bottom5DistrictSharePct}%\` | PCI Ratio \`${econ.pciMaxToMinRatio}x\` | Gini \`${econ.districtPciGini}\``,
        `- **Epistemic Governance:** Official DES FY 2023–24 observations, Chapters 1–5 calibrated 2024–25 analytical baselines, heuristic priority scores, and conditional 2034/2047 scenarios are strictly separated. District 2019 livestock disaggregation and district CFMS accounts remain \`UNAVAILABLE_OFFICIAL_DATA\`.`,
      ].join('\n');
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="vijayaap_unified_rc9_executive_brief.md"'
      );
      res.send(md);
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="vijayaap_unified_rc9_verified_package.json"'
    );
    res.json(
      wrapUnifiedResponse(
        snapshotVersion,
        [
          'OFFICIAL_OBSERVATION',
          'DERIVED_CALCULATION',
          'MODEL_ESTIMATE',
          'CONDITIONAL_PROJECTION',
          'UNAVAILABLE_OFFICIAL_DATA',
        ],
        {
          districts: ctx.dataService.getUnifiedDistrictRecords(),
          prioritizationSummary: {
            districtRankings: ctx.prioritization.districtRankings,
            sectorRankings: ctx.prioritization.sectorRankings,
            priorityCorridors: ctx.prioritization.priorityCorridors,
          },
        },
        [
          'Heuristic Investment Priority Index is NOT an official Government of AP ranking.',
          '26-district 2019 livestock counts and district CFMS fiscal ledgers remain UNAVAILABLE_OFFICIAL_DATA.',
          '2034 and 2047 figures are conditional illustrative scenarios, not guaranteed forecasts.',
        ]
      )
    );
  });

  return { router, context: ctx, auditLog };
}
