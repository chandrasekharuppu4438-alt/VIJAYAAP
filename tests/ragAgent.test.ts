import { describe, expect, it, vi } from 'vitest';
import { getHybridRagIndex, hybridSearchRag } from '../src/ai/ragEngine';
import {
  AGENT_TOOL_DECLARATIONS,
  executeDeterministicAgentTool,
} from '../src/ai/agentTools';
import {
  runMultiTurnAgenticStream,
  verifyResponseCitationsAndNumbers,
  type OrchestratorAiClientLike,
  type StreamInteractionEvent,
} from '../src/ai/orchestrator';

describe('Phase 5 Hybrid Semantic + BM25 RRF RAG Engine', () => {
  it('indexes all policies, 26 districts, 13 livestock records, 13 crosswalks, and methodology chunks', () => {
    const allChunks = getHybridRagIndex().getAllChunks();
    expect(allChunks.length).toBeGreaterThanOrEqual(68);
    expect(allChunks.filter((c) => c.sourceType === 'policy')).toHaveLength(12);
    expect(allChunks.filter((c) => c.sourceType === 'district')).toHaveLength(26);
    expect(allChunks.filter((c) => c.sourceType === 'livestock')).toHaveLength(13);
    expect(allChunks.filter((c) => c.sourceType === 'crosswalk')).toHaveLength(13);
    expect(allChunks.filter((c) => c.sourceType === 'methodology')).toHaveLength(4);
  });

  it('retrieves relevant chunks using domain synonym expansion and sourceType filters', () => {
    // Synonym: "shrimp" -> aquaculture / marine / fisheries
    const aquaHits = hybridSearchRag({ query: 'shrimp hatchery export incentives', sourceType: 'policy', topK: 4 });
    expect(aquaHits.length).toBeGreaterThan(0);
    expect(aquaHits.every((h) => h.sourceType === 'policy')).toBe(true);
    expect(aquaHits[0].sourceId).toBe('POL-MAR-2024');
    expect(aquaHits[0].hybridScore).toBeGreaterThan(0);

    // Synonym: "vizag" -> Visakhapatnam
    const vizagHits = hybridSearchRag({ query: 'vizag port industrial corridor GDDP', sourceType: 'district', topK: 3 });
    expect(vizagHits[0].districtId).toBe('visakhapatnam');

    // Synonym: "solar" -> renewable energy
    const solarHits = hybridSearchRag({ query: 'solar park incentives rayalaseema', sourceType: 'policy', topK: 3 });
    expect(solarHits[0].sourceId).toBe('POL-CE-2024');
  });

  it('boosts active UI district context in hybrid ranking when selectedDistrictId is supplied', () => {
    const hits = hybridSearchRag({
      query: 'district economic growth and per capita income',
      sourceType: 'district',
      selectedDistrictId: 'tirupati',
      topK: 5,
    });
    expect(hits.some((h) => h.districtId === 'tirupati')).toBe(true);
  });
});

describe('Phase 5 Deterministic Analytical Agent Tools', () => {
  it('declares 16 valid Interactions API function tools', () => {
    expect(AGENT_TOOL_DECLARATIONS).toHaveLength(16);
    const names = AGENT_TOOL_DECLARATIONS.map((t) => t.name);
    expect(names).toEqual([
      'search_knowledge_base',
      'query_district_analytics',
      'compute_gis_catchment',
      'run_investment_dcf',
      'run_ml_and_forecast_diagnostic',
      'optimize_state_budget',
      'run_macro_stress_test',
      'evaluate_policy_incentives',
      'simulate_swarna_andhra_2047',
      'optimize_investment_portfolio',
      'optimize_freight_logistics',
      'simulate_dairy_value_chain',
      'simulate_state_fiscal_frbm',
      'simulate_clean_energy_grid',
      'simulate_workforce_skill_dividend',
      'simulate_water_irrigation_basin',
    ]);
  });

  it('executes all 5 tools deterministically and enforces Zod validation on bad inputs', () => {
    const kb = executeDeterministicAgentTool('search_knowledge_base', {
      query: '13 district livestock cattle buffalo',
      sourceType: 'livestock',
      topK: 3,
    });
    expect(Array.isArray(kb.data)).toBe(true);
    expect((kb.data as unknown[]).length).toBe(3);

    const dist = executeDeterministicAgentTool('query_district_analytics', {
      region: 'Rayalaseema',
      sortBy: 'deiScore',
      limit: 4,
    });
    const distRows = dist.data as Array<{ region: string; deiScore: number }>;
    expect(distRows).toHaveLength(4);
    expect(distRows.every((r) => r.region === 'Rayalaseema')).toBe(true);
    expect(distRows[0].deiScore).toBeGreaterThanOrEqual(distRows[1].deiScore);

    const gis = executeDeterministicAgentTool('compute_gis_catchment', {
      districtId: 'Visakhapatnam', // tests fuzzy resolution
      radiusKm: 150,
    });
    const gisData = gis.data as { originDistrict: string; nearbyInfrastructure: unknown[]; nearbyDistricts: unknown[] };
    expect(gisData.originDistrict).toBe('Visakhapatnam');
    expect(gisData.nearbyInfrastructure.length).toBeGreaterThan(0);

    const dcf = executeDeterministicAgentTool('run_investment_dcf', {
      districtId: 'tirupati',
      sectorId: 'manufacturing',
      capexCr: 120,
      annualRevenueCr: 95,
      annualOpexCr: 55,
      discountRatePct: 11,
    });
    const dcfData = dcf.data as { valuation: { npvCr: number; avgAfterTaxDscr: number } };
    expect(Number.isFinite(dcfData.valuation.npvCr)).toBe(true);
    expect(dcfData.valuation.avgAfterTaxDscr).toBeGreaterThan(0);

    const ml = executeDeterministicAgentTool('run_ml_and_forecast_diagnostic', {
      districtId: 'visakhapatnam',
      horizonYears: 5,
    });
    const mlData = ml.data as {
      etsWalkForward: { backtestMapePct: number; pointForecastCr: number };
      shapAttribution: { topDrivers: unknown[] };
      isolationForest: { anomalyScore: number };
    };
    expect(mlData.etsWalkForward.backtestMapePct).toBeGreaterThanOrEqual(0);
    expect(mlData.etsWalkForward.pointForecastCr).toBeGreaterThan(0);
    expect(mlData.shapAttribution.topDrivers).toHaveLength(5);
    expect(mlData.isolationForest.anomalyScore).toBeGreaterThan(0);

    // Invalid input rejection via Zod
    const badGis = executeDeterministicAgentTool('compute_gis_catchment', {
      districtId: 'mars-colony',
      radiusKm: 9999,
    });
    expect((badGis.data as { error?: string }).error).toBeTruthy();

    const unknownTool = executeDeterministicAgentTool('drop_database', {});
    expect((unknownTool.data as { error?: string }).error).toContain('not registered');
  });
});

describe('Phase 5 Citation & Numeric Grounding Verifier & Streaming Orchestrator', () => {
  it('verifies canonical policy citations and flags fabricated policy tags', () => {
    const chunks = hybridSearchRag({ query: 'Visakhapatnam industrial policy', topK: 4 });
    const toolOut = executeDeterministicAgentTool('query_district_analytics', {
      districtIds: ['visakhapatnam'],
    });

    const toolRow = (toolOut.data as Array<{ gddpCurrentCr: number; deiScore: number }>)[0];
    const groundedAnswer = `Visakhapatnam records GDDP ₹${toolRow.gddpCurrentCr.toLocaleString('en-IN')} Cr and DEI ${toolRow.deiScore} under [POL-IND-2024] and [DS-001].`;
    const okReport = verifyResponseCitationsAndNumbers(groundedAnswer, chunks, [toolOut]);
    expect(okReport.groundingStatus).toBe('verified');
    expect(okReport.invalidPolicyMentions).toEqual([]);
    expect(okReport.verifiedCitations.some((c) => c.startsWith('POL-IND-2024'))).toBe(true);
    expect(okReport.groundedNumbersCount).toBeGreaterThanOrEqual(2);

    const badAnswer =
      'Under [POL-FAKE-999], Visakhapatnam reaches 987,654 Cr with 77.7% growth and 666,555 PCI and 44.4 score.';
    const cautionReport = verifyResponseCitationsAndNumbers(badAnswer, chunks, [toolOut]);
    expect(cautionReport.groundingStatus).toBe('caution');
    expect(cautionReport.invalidPolicyMentions).toEqual(['POL-FAKE-999']);
  });

  it('executes a stateless multi-round streaming tool-calling loop and verifies output', async () => {
    let callCount = 0;
    const createSpy = vi.fn<
      (params: Record<string, unknown>) => Promise<AsyncIterable<StreamInteractionEvent>>
    >(async () => {
      callCount += 1;
      if (callCount === 1) {
        // Round 1: Model requests deterministic GIS catchment tool
        async function* round1(): AsyncIterable<StreamInteractionEvent> {
          yield {
            event_type: 'step.stop',
            step: {
              type: 'function_call',
              id: 'call_gis_1',
              name: 'compute_gis_catchment',
              arguments: { districtId: 'visakhapatnam', radiusKm: 150 },
            },
          };
          yield {
            event_type: 'interaction.completed',
            interaction: {
              steps: [
                {
                  type: 'function_call',
                  id: 'call_gis_1',
                  name: 'compute_gis_catchment',
                  arguments: { districtId: 'visakhapatnam', radiusKm: 150 },
                },
              ],
            },
          };
        }
        return round1();
      }

      // Round 2: Model streams final grounded tokens
      async function* round2(): AsyncIterable<StreamInteractionEvent> {
        yield {
          event_type: 'step.delta',
          delta: { type: 'text', text: 'Within 150 km of Visakhapatnam, ' },
        };
        yield {
          event_type: 'step.delta',
          delta: { type: 'text', text: 'port logistics align with [POL-IND-2024] and [DS-007].' },
        };
        yield {
          event_type: 'interaction.completed',
          interaction: { steps: [] },
        };
      }
      return round2();
    });

    const mockAi: OrchestratorAiClientLike = { interactions: { create: createSpy } };
    const tokens: string[] = [];
    const startedTools: string[] = [];
    const completedTools: string[] = [];
    let sourcesCount = 0;

    const result = await runMultiTurnAgenticStream({
      ai: mockAi,
      messages: [
        { role: 'user', content: 'Which ports are within 150 km of Visakhapatnam?' },
      ],
      selectedDistrictId: 'visakhapatnam',
      language: 'en',
      timeoutMs: 10_000,
      handlers: {
        onSources: (chunks) => {
          sourcesCount = chunks.length;
        },
        onToolStart: (p) => startedTools.push(p.name),
        onToolResult: (p) => completedTools.push(p.name),
        onToken: (t) => tokens.push(t),
        onVerified: () => undefined,
      },
    });

    expect(createSpy).toHaveBeenCalledTimes(2);
    // Verify store: false and stateless function_result continuation on round 2
    const firstCallParams = createSpy.mock.calls[0][0] as Record<string, unknown>;
    const secondCallParams = createSpy.mock.calls[1][0] as Record<string, unknown>;
    expect(firstCallParams.store).toBe(false);
    expect(firstCallParams.stream).toBe(true);
    expect(secondCallParams.store).toBe(false);
    const secondInput = secondCallParams.input as Array<{ type: string; name?: string }>;
    expect(secondInput.some((s) => s.type === 'function_result' && s.name === 'compute_gis_catchment')).toBe(true);

    expect(sourcesCount).toBe(6);
    expect(startedTools).toEqual(['compute_gis_catchment']);
    expect(completedTools).toEqual(['compute_gis_catchment']);
    expect(tokens.join('')).toContain('Visakhapatnam');
    expect(result.verification.groundingStatus).toBe('verified');
    expect(result.verification.verifiedCitations.some((c) => c.startsWith('POL-IND-2024'))).toBe(true);
  });

  it('respects AbortSignal cancellation cleanly', async () => {
    const controller = new AbortController();
    controller.abort();

    const mockAi: OrchestratorAiClientLike = {
      interactions: {
        create: vi.fn(async () => ({ output_text: 'should not run' })),
      },
    };

    await expect(
      runMultiTurnAgenticStream({
        ai: mockAi,
        messages: [{ role: 'user', content: 'Cancel me immediately' }],
        language: 'en',
        timeoutMs: 5000,
        abortSignal: controller.signal,
        handlers: {
          onSources: () => undefined,
          onToolStart: () => undefined,
          onToolResult: () => undefined,
          onToken: () => undefined,
          onVerified: () => undefined,
        },
      })
    ).rejects.toThrow('REQUEST_ABORTED');
  });
});
