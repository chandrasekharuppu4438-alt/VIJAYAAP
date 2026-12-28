import { createCh7ServiceContext } from '../../ch7/api/ch7Router';
import { createCh7ExpressApp } from '../../ch7/server/ch7Server';
import type { Ch7AiWorkflowFunction } from '../../ch7/core/types';

const ROOT = process.cwd();

const LIVE_EVAL_CASES: Array<{
  workflowFunction: Ch7AiWorkflowFunction;
  districtId?: string;
  query: string;
}> = [
  {
    workflowFunction: 'official_data_research',
    query: 'List verified Chapter 6 official dataset sources and explicitly state credential-gated missing datasets.',
  },
  {
    workflowFunction: 'data_quality_validation',
    query: 'Summarize composite dataset quality scores, SHA-256 verification status, and known anomalies.',
  },
  {
    workflowFunction: 'economic_analysis',
    districtId: 'visakhapatnam',
    query: 'Analyze Andhra Pradesh FY 2023-24 26-district GDDP disparity, Visakhapatnam benchmark, and FRBM deficit.',
  },
  {
    workflowFunction: 'district_benchmarking',
    districtId: 'tirupati',
    query: 'Benchmark Tirupati LGD mandals, geographic crosswalk coverage, and parent-13 lineage.',
  },
  {
    workflowFunction: 'investment_opportunity_discovery',
    districtId: 'ntr',
    query: 'Identify verified economic anchors and priority sectors for NTR district without fabricating CFMS figures.',
  },
  {
    workflowFunction: 'economic_scenario_analysis',
    districtId: 'ananthapuramu',
    query: 'Explain conditional Vision 2047 scenario assumptions and fiscal execution risks for Ananthapuramu.',
  },
  {
    workflowFunction: 'policy_executive_report',
    query: 'Draft a concise verified executive policy brief distinguishing official facts, derived calculations, and gaps.',
  },
];

async function run() {
  // 1. Server startup, memory, concurrent HTTP benchmark & clean shutdown
  const bootStart = Date.now();
  const app = createCh7ExpressApp(ROOT);
  const server = await new Promise<import('http').Server>((resolve) => {
    const s = app.listen(3071, '127.0.0.1', () => resolve(s));
  });
  const bootMs = Date.now() - bootStart;

  const urls = [
    'http://127.0.0.1:3071/api/ch7/health',
    'http://127.0.0.1:3071/api/ch7/overview',
    'http://127.0.0.1:3071/api/ch7/districts',
    'http://127.0.0.1:3071/api/ch7/investment/matrix',
    'http://127.0.0.1:3071/api/ch7/gis',
    'http://127.0.0.1:3071/api/ch7/livestock',
    'http://127.0.0.1:3071/api/ch7/export/csv',
  ];
  const latencies: number[] = [];
  const concurrentRuns = await Promise.all(
    Array.from({ length: 28 }, (_, i) => urls[i % urls.length]).map(async (u) => {
      const t0 = Date.now();
      const resp = await fetch(u);
      await resp.text();
      const dt = Date.now() - t0;
      latencies.push(dt);
      return resp.status;
    })
  );
  latencies.sort((a, b) => a - b);
  const p50Ms = latencies[Math.floor(latencies.length * 0.5)];
  const p95Ms = latencies[Math.floor(latencies.length * 0.95)];

  const shutdownStart = Date.now();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  const shutdownMs = Date.now() - shutdownStart;

  // 2. Repeated Live Gemini Grounding Evaluation across ALL 7 Agentic AI Workflows (concurrent, 60s timeout)
  const ctx = createCh7ServiceContext(ROOT, { aiTimeoutMs: 60_000 });
  const aiEvaluations = await Promise.all(
    LIVE_EVAL_CASES.map(async (testCase) => {
      const t0 = Date.now();
      try {
        const task = await ctx.orchestrator.executeWorkflowTask({
          workflowFunction: testCase.workflowFunction,
          districtId: testCase.districtId,
          query: testCase.query,
          useLiveModel: true,
        });
        const elapsedMs = Date.now() - t0;
        return {
          workflowFunction: testCase.workflowFunction,
          districtId: testCase.districtId ?? 'all-26',
          taskId: task.taskId,
          executionMode: task.executionMode,
          modelUsed: task.modelUsed,
          elapsedMs,
          error: null as string | null,
          totalNumericClaimsChecked: task.groundingAudit.totalNumericClaimsChecked,
          groundedCount: task.groundingAudit.groundedCount,
          ungroundedTokens: task.groundingAudit.ungroundedTokens,
          antiFabricationPassed: task.groundingAudit.antiFabricationPassed,
          fabricationViolations: task.groundingAudit.fabricationViolations,
          evidenceReferenceIds: task.evidenceReferences.map((e) => `${e.evidenceId}:${e.sourceId}`),
          disclosedGapCount: task.disclosedDataGaps.length,
          hasFivePartStructure:
            task.structuredOutput.verifiedFacts.length > 0 &&
            task.structuredOutput.derivedCalculations.length > 0 &&
            task.structuredOutput.explicitAssumptions.length > 0 &&
            task.structuredOutput.interpretations.length > 0 &&
            task.structuredOutput.recommendations.length > 0,
        };
      } catch (err) {
        return {
          workflowFunction: testCase.workflowFunction,
          districtId: testCase.districtId ?? 'all-26',
          taskId: 'FAILED_OR_TIMEOUT',
          executionMode: 'ERROR',
          modelUsed: 'gemini-helium',
          elapsedMs: Date.now() - t0,
          error: err instanceof Error ? err.message : String(err),
          totalNumericClaimsChecked: 0,
          groundedCount: 0,
          ungroundedTokens: [] as string[],
          antiFabricationPassed: false,
          fabricationViolations: [] as string[],
          evidenceReferenceIds: [] as string[],
          disclosedGapCount: 0,
          hasFivePartStructure: false,
        };
      }
    })
  );

  // 3. Gemini Timeout / Outage Resilience Test (1ms timeout triggers AiWorkflowTimeoutError cleanly)
  const timeoutCtx = createCh7ServiceContext(ROOT, { aiTimeoutMs: 1 });
  let timeoutHandledCleanly = false;
  try {
    await timeoutCtx.orchestrator.executeWorkflowTask({
      workflowFunction: 'economic_analysis',
      query: 'Evaluate Visakhapatnam GDDP',
      districtId: 'visakhapatnam',
      useLiveModel: true,
    });
  } catch (err) {
    timeoutHandledCleanly = err instanceof Error && err.name === 'AiWorkflowTimeoutError';
  }

  const totalClaims = aiEvaluations.reduce((s, r) => s + r.totalNumericClaimsChecked, 0);
  const totalGrounded = aiEvaluations.reduce((s, r) => s + r.groundedCount, 0);
  const workflowsPassed = aiEvaluations.filter((r) => r.antiFabricationPassed).length;
  const mem = process.memoryUsage();

  console.log(
    JSON.stringify(
      {
        resilienceAndPerformance: {
          bootMs,
          shutdownMs,
          concurrentRequests: concurrentRuns.length,
          allHttp200: concurrentRuns.every((s) => s === 200),
          p50Ms,
          p95Ms,
          maxMs: latencies[latencies.length - 1],
          timeoutHandledCleanly,
          rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
          heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
        },
        liveAiSummary: {
          workflowsTested: aiEvaluations.length,
          workflowsPassedStrictZeroUngrounded: workflowsPassed,
          totalNumericClaimsChecked: totalClaims,
          totalGroundedClaims: totalGrounded,
          overallGroundingRatePct:
            totalClaims > 0 ? Math.round((totalGrounded / totalClaims) * 10000) / 100 : 100,
        },
        aiEvaluations,
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
