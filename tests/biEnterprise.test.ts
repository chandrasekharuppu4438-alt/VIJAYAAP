import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  aggregateObservationsSafely,
  BI_REPORT_TEMPLATES,
  buildBiReport,
  exportBiReportCsv,
  exportBiReportHtml,
  MAX_BI_BATCH_ITEMS,
  runBoundedBiBatch,
} from '../src/data/unified/biAnalyticsEngine';
import { defaultUnifiedDataService } from '../src/data/unified/unifiedDataService';

describe('Phase 4 Workstream I — Enterprise Power BI & Business Intelligence', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('enforces semantic aggregation policies and blocks non-additive sums', () => {
    const gddpObs = defaultUnifiedDataService.getObservations({
      indicatorId: 'IND-ECON-GDDP-CUR',
      referencePeriod: '2024-25',
    });
    const sumRes = aggregateObservationsSafely(gddpObs, 'IND-ECON-GDDP-CUR');
    expect(sumRes.method).toBe('sum');
    expect(sumRes.value).toBeGreaterThan(0);

    const roadObs = defaultUnifiedDataService.getObservations({
      indicatorId: 'IND-INFRA-ROAD-NETWORK',
    });
    const blocked = aggregateObservationsSafely(roadObs, 'IND-INFRA-ROAD-NETWORK');
    expect(blocked.value).toBeNull();
    expect(blocked.method).toBe('blocked_non_additive');
  });

  it('builds 8 report templates and exports formula-sanitized CSV and XSS-safe HTML', () => {
    expect(BI_REPORT_TEMPLATES).toHaveLength(8);
    const report = buildBiReport({
      templateId: 'agriculture_livestock',
      userNotes: '=CMD("evil") <script>alert(1)</script>',
    });
    expect(report.provenanceCounts.MISSING).toBe(26);
    expect(report.provenanceCounts.ILLUSTRATIVE).toBe(26);

    const csv = exportBiReportCsv(report);
    expect(csv).toContain(report.datasetVersion);
    expect(csv).toContain('MISSING');

    const html = exportBiReportHtml(report);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('runs bounded batch forecast evaluation with partial failure handling and max size guard', () => {
    const batch = runBoundedBiBatch(analytics, ['visakhapatnam', 'invalid-district-xyz', 'ntr']);
    expect(batch.requestedCount).toBe(3);
    expect(batch.succeededCount).toBe(2);
    expect(batch.failedCount).toBe(1);
    expect(batch.results[1].status).toBe('error');

    const tooMany = Array.from({ length: MAX_BI_BATCH_ITEMS + 1 }, () => 'visakhapatnam');
    expect(() => runBoundedBiBatch(analytics, tooMany)).toThrow(/exceeds MAX_BI_BATCH_ITEMS/);
  });
});
