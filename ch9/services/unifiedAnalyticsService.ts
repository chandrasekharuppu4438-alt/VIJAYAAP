import {
  buildAll26DistrictProfiles,
} from '../../ch7/engines/districtIntelligenceEngine.ts';
import {
  buildInvestmentPrioritization,
} from '../../ch7/engines/investmentPrioritizationEngine.ts';
import {
  buildGisSpatialIntelligence,
  buildLivestockHistoricalIntelligence,
} from '../../ch7/engines/livestockAndGisEngine.ts';
import {
  getDefaultScenarioConfig,
  runInvestmentScenarioModel,
} from '../../ch7/engines/scenarioModellingEngine.ts';
import {
  Ch7AgenticOrchestrator,
} from '../../ch7/ai/orchestrator.ts';
import type { ScenarioConfigInput } from '../../ch7/core/types.ts';
import {
  createOfficialDataFoundationService,
  type OfficialDataFoundationService,
} from './officialDataAdapter.ts';

export interface UnifiedAnalyticsContext {
  workspaceRoot: string;
  dataService: OfficialDataFoundationService;
  profiles26: ReturnType<typeof buildAll26DistrictProfiles>;
  prioritization: ReturnType<typeof buildInvestmentPrioritization>;
  livestock: ReturnType<typeof buildLivestockHistoricalIntelligence>;
  gis: ReturnType<typeof buildGisSpatialIntelligence>;
  orchestrator: Ch7AgenticOrchestrator;
  getScenarioPresets(): {
    conservative: ReturnType<typeof runInvestmentScenarioModel>;
    baseline: ReturnType<typeof runInvestmentScenarioModel>;
    optimistic: ReturnType<typeof runInvestmentScenarioModel>;
  };
  simulateScenario(config: ScenarioConfigInput): ReturnType<typeof runInvestmentScenarioModel>;
}

/**
 * Integrates all 12 Chapter 7 analytical & AI capabilities (A–L) behind a single
 * reusable service context backed by Chapter 6 Snapshot v6.0.0.
 */
export function createUnifiedAnalyticsContext(
  workspaceRoot: string = process.cwd(),
  options?: { aiTimeoutMs?: number }
): UnifiedAnalyticsContext {
  const dataService = createOfficialDataFoundationService(workspaceRoot);
  const store = dataService.store;
  const profiles26 = buildAll26DistrictProfiles(store);
  const prioritization = buildInvestmentPrioritization(store, profiles26);
  const livestock = buildLivestockHistoricalIntelligence(store);
  const gis = buildGisSpatialIntelligence(store, profiles26, prioritization.priorityCorridors);
  const orchestrator = new Ch7AgenticOrchestrator({
    workspaceRoot,
    store,
    profiles: profiles26,
    prioritization,
    aiTimeoutMs: options?.aiTimeoutMs,
  });

  const scenarioTargets = profiles26.map((p) => ({
    districtId: p.districtId,
    districtName: p.districtName,
    base2023_24GddpCr: p.gddp2023_24Cr.value ?? 0,
    region: p.region,
  }));

  return {
    workspaceRoot,
    dataService,
    profiles26,
    prioritization,
    livestock,
    gis,
    orchestrator,
    getScenarioPresets() {
      return {
        conservative: runInvestmentScenarioModel(
          getDefaultScenarioConfig('Conservative'),
          scenarioTargets
        ),
        baseline: runInvestmentScenarioModel(
          getDefaultScenarioConfig('Baseline'),
          scenarioTargets
        ),
        optimistic: runInvestmentScenarioModel(
          getDefaultScenarioConfig('Optimistic'),
          scenarioTargets
        ),
      };
    },
    simulateScenario(config: ScenarioConfigInput) {
      return runInvestmentScenarioModel(config, scenarioTargets);
    },
  };
}
