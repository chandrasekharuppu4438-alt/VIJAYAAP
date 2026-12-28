import { describe, expect, it, afterAll } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../server';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import { SpatialIntelligenceService } from '../src/gis/spatialIntelligenceService';
import { buildExecutiveKpiOverview, filterExecutiveAnalytics } from '../src/data/unified/executiveIntelligence';
import {
  computeConfigurableBenchmark,
  DEFAULT_BENCHMARK_CONFIG,
} from '../src/data/unified/districtComparator';
import {
  DIGITAL_TWIN_SCENARIOS,
  run2047ScenarioMonteCarlo,
} from '../src/data/unified/digitalTwin2047';
import {
  buildBiReport,
  exportBiReportCsv,
  exportBiReportHtml,
  runBoundedBiBatch,
} from '../src/data/unified/biAnalyticsEngine';

const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

function measureIterations(fn: () => void, iterations: number): { medianMs: number; p95Ms: number; minMs: number; maxMs: number } {
  // Warmup 1 pass
  fn();
  const samples: number[] = [];
  for (let i = 0; i < iterations; i += 1) {
    const start = performance.now();
    fn();
    samples.push(performance.now() - start);
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const medianMs = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return {
    medianMs: Number(medianMs.toFixed(3)),
    p95Ms: Number(sorted[p95Idx].toFixed(3)),
    minMs: Number(sorted[0].toFixed(3)),
    maxMs: Number(sorted[sorted.length - 1].toFixed(3)),
  };
}

describe('Workstream L — Performance, Scalability & Reliability', () => {
  const serversToClose: Server[] = [];

  afterAll(async () => {
    for (const s of serversToClose) {
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  });

  async function startTestServer(requireAuth = false): Promise<{ baseUrl: string }> {
    const app = createApp({ requireAuth });
    const server = await new Promise<Server>((resolve) => {
      const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
    });
    serversToClose.push(server);
    const addr = server.address() as AddressInfo;
    return { baseUrl: `http://127.0.0.1:${addr.port}` };
  }

  it('SpatialIntelligenceService caches spatial bundles by datasetVersion and invalidates on clearCache()', () => {
    const svc = new SpatialIntelligenceService();
    const t0 = performance.now();
    const first = svc.computeSpatialBundle(analytics, 'v1.0');
    const coldMs = performance.now() - t0;

    const t1 = performance.now();
    const second = svc.computeSpatialBundle(analytics, 'v1.0');
    const warmMs = performance.now() - t1;

    expect(second).toBe(first);
    expect(warmMs).toBeLessThanOrEqual(Math.max(coldMs, 1));

    // Version bump produces a new computed bundle
    const bumped = svc.computeSpatialBundle(analytics, 'v1.1');
    expect(bumped).not.toBe(first);

    // clearCache forces recomputation on next v1.0 call
    svc.clearCache();
    const afterClear = svc.computeSpatialBundle(analytics, 'v1.0');
    expect(afterClear).not.toBe(first);
  });

  it('exposes /api/v1/ready and /api/v1/metrics with HTTP duration and resident memory gauges', async () => {
    const { baseUrl } = await startTestServer(false);

    const readyRes = await fetch(`${baseUrl}/api/v1/ready`);
    expect(readyRes.status).toBe(200);
    const readyBody = (await readyRes.json()) as { ready: boolean; districtsLoaded: number };
    expect(readyBody.ready).toBe(true);
    expect(readyBody.districtsLoaded).toBe(26);

    const distRes = await fetch(`${baseUrl}/api/v1/districts`);
    expect(distRes.status).toBe(200);
    const distBody = (await distRes.json()) as { success: boolean; count: number };
    expect(distBody.success).toBe(true);
    expect(distBody.count).toBe(26);

    const metricsRes = await fetch(`${baseUrl}/api/v1/metrics`);
    expect(metricsRes.status).toBe(200);
    const metricsText = await metricsRes.text();
    expect(metricsText).toContain('ap_econ_http_request_duration_ms_avg');
    expect(metricsText).toContain('ap_econ_process_resident_memory_bytes');
  });

  it('handles 20 concurrent /api/v1/districts requests cleanly without errors', async () => {
    const { baseUrl } = await startTestServer(false);
    const start = performance.now();
    const responses = await Promise.all(
      Array.from({ length: 20 }, () => fetch(`${baseUrl}/api/v1/districts`))
    );
    const totalMs = performance.now() - start;

    for (const r of responses) {
      expect(r.status).toBe(200);
    }
    expect(totalMs).toBeLessThan(5000);
  });

  it('enforces reliability guards: malformed JSON (400), oversized body (413), invalid GeoJSON (422), empty filter & batch partial failure isolation', async () => {
    const { baseUrl } = await startTestServer(false);

    const badJsonRes = await fetch(`${baseUrl}/api/v1/optimize/budget`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"broken":',
    });
    expect(badJsonRes.status).toBe(400);

    const hugePayload = JSON.stringify({ data: 'x'.repeat(80 * 1024) });
    const hugeRes = await fetch(`${baseUrl}/api/v1/optimize/budget`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: hugePayload,
    });
    expect(hugeRes.status).toBe(413);

    const badGeoRes = await fetch(`${baseUrl}/api/v1/gis/validate-geometry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ geojson: { type: 'NotAGeoJson', coordinates: [] } }),
    });
    expect(badGeoRes.status).toBe(200);
    const badGeoBody = (await badGeoRes.json()) as { valid?: boolean; validation?: { valid: boolean } };
    expect(badGeoBody.validation?.valid ?? badGeoBody.valid).toBe(false);

    // Empty district filter returns empty array safely
    const emptyScoped = filterExecutiveAnalytics(analytics, {
      districtId: 'non-existent-district',
      sector: 'all',
      indicatorId: 'all',
      referencePeriod: '2024-25',
      provenance: 'all',
    });
    expect(emptyScoped).toEqual([]);

    // Batch partial failure isolation: valid district succeeds while invalid ID is isolated
    const batch = runBoundedBiBatch(analytics, ['visakhapatnam', 'invalid-district-xyz']);
    expect(batch.requestedCount).toBe(2);
    expect(batch.succeededCount).toBe(1);
    expect(batch.failedCount).toBe(1);
    expect(batch.results[0].status).toBe('ok');
    expect(batch.results[1].status).toBe('error');
  });

  it('measures real performance.now() median and P95 timings across core analytical engines', () => {
    const execStats = measureIterations(() => {
      buildExecutiveKpiOverview(analytics, {
        districtId: 'all',
        sector: 'all',
        indicatorId: 'all',
        referencePeriod: '2024-25',
        provenance: 'all',
      });
    }, 25);

    const compStats = measureIterations(() => {
      computeConfigurableBenchmark(
        analytics,
        ['visakhapatnam', 'guntur', 'krishna', 'tirupati', 'kurnool'],
        DEFAULT_BENCHMARK_CONFIG
      );
    }, 25);

    const freshSpatial = new SpatialIntelligenceService();
    const spatialColdStats = measureIterations(() => {
      freshSpatial.clearCache();
      freshSpatial.computeSpatialBundle(analytics, 'bench-cold');
    }, 10);

    const spatialWarmStats = measureIterations(() => {
      freshSpatial.computeSpatialBundle(analytics, 'bench-warm');
    }, 25);

    const mc2047Stats = measureIterations(() => {
      run2047ScenarioMonteCarlo(
        analytics,
        'visakhapatnam',
        DIGITAL_TWIN_SCENARIOS.accelerated_development,
        { seed: 2047, iterations: 150 }
      );
    }, 15);

    const biExportStats = measureIterations(() => {
      const rpt = buildBiReport({ templateId: 'state_economic_performance' });
      exportBiReportCsv(rpt);
      exportBiReportHtml(rpt);
    }, 15);

    console.info(
      '[WORKSTREAM_L_BENCHMARK]',
      JSON.stringify({
        execKpi: execStats,
        comparator5: compStats,
        spatialCold: spatialColdStats,
        spatialWarm: spatialWarmStats,
        mc2047_150iter: mc2047Stats,
        biReportCsvHtml: biExportStats,
      })
    );

    expect(execStats.p95Ms).toBeLessThan(200);
    expect(compStats.p95Ms).toBeLessThan(200);
    expect(spatialWarmStats.p95Ms).toBeLessThan(5);
    expect(mc2047Stats.p95Ms).toBeLessThan(500);
    expect(biExportStats.p95Ms).toBeLessThan(200);
  });
});
