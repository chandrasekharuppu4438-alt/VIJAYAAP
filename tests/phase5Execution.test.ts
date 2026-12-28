import { describe, expect, it, afterAll } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../server';
import {
  LiveIngestionOrchestrator,
  OFFICIAL_DATA_SOURCE_REGISTRY,
} from '../src/ingestion/liveDataEngine';
import { SpatialIntelligenceService } from '../src/gis/spatialIntelligenceService';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import { validateServerEnvironment } from '../src/config/envValidation';

describe('Phase 5 — Live Data Engine, Source Registry, Env Validation & Load Checks', () => {
  const serversToClose: Server[] = [];

  afterAll(async () => {
    for (const s of serversToClose) {
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  });

  it('registers official AP data sources with explicit provenance and missing GIS/livestock disclosures', () => {
    expect(OFFICIAL_DATA_SOURCE_REGISTRY.length).toBeGreaterThanOrEqual(8);
    const gisSource = OFFICIAL_DATA_SOURCE_REGISTRY.find((s) => s.sourceId === 'SRC-SOI-APSAC-GIS');
    expect(gisSource?.provenanceClassification).toBe('MISSING');
    expect(gisSource?.ingestionStatus).toBe('MISSING_EXTERNAL');

    const livestockSource = OFFICIAL_DATA_SOURCE_REGISTRY.find((s) => s.sourceId === 'SRC-DAHD-LIVESTOCK-20');
    expect(livestockSource?.provenanceClassification).toBe('OFFICIAL_VERIFIED');
    expect(livestockSource?.limitations).toContain('26-district disaggregation is MISSING');
  });

  it('LiveIngestionOrchestrator detects duplicates, retries transient failures, enforces timeouts, and invalidates spatial caches', async () => {
    const orchestrator = new LiveIngestionOrchestrator('2024-25-baseline-v1');
    const spatialSvc = new SpatialIntelligenceService();
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

    const cachedBefore = spatialSvc.computeSpatialBundle(analytics, '2024-25-baseline-v1');
    orchestrator.onDatasetUpdated(() => spatialSvc.clearCache());

    let attempts = 0;
    const firstRun = await orchestrator.executeWithRetry(
      'SRC-AP-DES-GDDP',
      'district,gddp\nvisakhapatnam,185000',
      async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error('Transient upstream read error');
        }
        return { rows: 1 };
      },
      { maxAttempts: 3, timeoutMs: 2000 }
    );

    expect(firstRun.status).toBe('accepted');
    expect(firstRun.attempts).toBe(2);
    expect(firstRun.datasetVersion).toBe('2024-25-baseline-v1-r1');

    // Cache must have been invalidated by onDatasetUpdated callback
    const afterInvalidation = spatialSvc.computeSpatialBundle(analytics, '2024-25-baseline-v1');
    expect(afterInvalidation).not.toBe(cachedBefore);

    // Duplicate payload must be skipped without re-running worker
    const dupRun = await orchestrator.executeWithRetry(
      'SRC-AP-DES-GDDP',
      'district,gddp\nvisakhapatnam,185000',
      async () => ({ rows: 1 })
    );
    expect(dupRun.status).toBe('duplicate_skipped');
    expect(dupRun.attempts).toBe(0);

    // Timeout guard must fail cleanly and record in auditLog
    const timeoutRun = await orchestrator.executeWithRetry(
      'SRC-AP-DES-GDDP',
      'district,gddp\nguntur,120000',
      () => new Promise((resolve) => setTimeout(() => resolve({ rows: 1 }), 500)),
      { maxAttempts: 1, timeoutMs: 50 }
    );
    expect(timeoutRun.status).toBe('failed');
    expect(timeoutRun.error).toContain('timeout');

    const status = orchestrator.getStatus();
    expect(status.totalRuns).toBe(3);
    expect(status.failedRuns).toBe(1);
    expect(status.trackedChecksums).toBe(1);
  });

  it('validates staging/production environment variables without exposing secrets', () => {
    const prodMissing = validateServerEnvironment({ NODE_ENV: 'production' });
    expect(prodMissing.valid).toBe(false);
    expect(prodMissing.errors.length).toBeGreaterThanOrEqual(2);

    const prodValid = validateServerEnvironment({
      NODE_ENV: 'production',
      REQUIRE_API_AUTH: 'true',
      APP_URL: 'https://vijayaap.example.gov.in',
      GEMINI_API_KEY: 'test-key-placeholder',
    });
    expect(prodValid.valid).toBe(true);
    expect(prodValid.errors).toEqual([]);
    expect(prodValid.checks.hasGeminiKey).toBe(true);
  });

  it('serves GET /api/v1/data-quality/sources and handles 50 concurrent API requests cleanly', async () => {
    const app = createApp({ requireAuth: false, apiRateLimitMax: 200 });
    const server = await new Promise<Server>((resolve) => {
      const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
    });
    serversToClose.push(server);
    const addr = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const sourcesRes = await fetch(`${baseUrl}/api/v1/data-quality/sources`);
    expect(sourcesRes.status).toBe(200);
    const sourcesJson = (await sourcesRes.json()) as { success: boolean; sourceCount: number };
    expect(sourcesJson.success).toBe(true);
    expect(sourcesJson.sourceCount).toBeGreaterThanOrEqual(8);

    const start = performance.now();
    const responses = await Promise.all(
      Array.from({ length: 50 }, (_, idx) =>
        fetch(`${baseUrl}${idx % 2 === 0 ? '/api/v1/districts' : '/api/v1/data-quality/sources'}`)
      )
    );
    const elapsedMs = performance.now() - start;

    for (const r of responses) {
      expect(r.status).toBe(200);
    }
    console.info('[PHASE_5_LOAD_50_REQ]', JSON.stringify({ requests: 50, totalMs: Number(elapsedMs.toFixed(2)) }));
    expect(elapsedMs).toBeLessThan(8000);
  });
});
