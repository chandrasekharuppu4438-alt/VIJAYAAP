import type { ComputedDistrictAnalytics } from '../../types/economic';
import { resolveCanonicalDistrictId } from './administrativeStandard';
import type { CanonicalObservation, UnifiedProvenanceClassification } from './canonicalTypes';
import { buildExecutiveDataQualitySummary } from './executiveIntelligence';
import { getCanonicalIndicator } from './indicatorRegistry';
import { defaultUnifiedDataService } from './unifiedDataService';
import { runRollingOriginForecastEvaluation } from '../../ml/rollingForecast';

export type BiReportTemplateId =
  | 'state_economic_performance'
  | 'district_development_profile'
  | 'agriculture_livestock'
  | 'investment_industry'
  | 'fiscal_performance'
  | 'infrastructure_intelligence'
  | 'scenario_2047_analysis'
  | 'data_quality_coverage';

export interface BiReportTemplate {
  id: BiReportTemplateId;
  label: string;
  indicatorIds: string[];
  description: string;
}

export const BI_REPORT_TEMPLATES: BiReportTemplate[] = [
  {
    id: 'state_economic_performance',
    label: 'State Economic Performance',
    indicatorIds: ['IND-ECON-GDDP-CUR', 'IND-ECON-NDDP-CUR', 'IND-ECON-PCI', 'IND-ECON-DEI'],
    description: '26-district GDDP, NDDP, PCI, and DEI baseline summary.',
  },
  {
    id: 'district_development_profile',
    label: 'District Development Profile',
    indicatorIds: ['IND-ECON-DEI', 'IND-ECON-GDDP-CUR', 'IND-POP-TOTAL'],
    description: 'Single- or multi-district canonical profile.',
  },
  {
    id: 'agriculture_livestock',
    label: 'Agriculture & Livestock',
    indicatorIds: ['IND-LIVE-CATTLE-13', 'IND-LIVE-BUFFALO-13', 'IND-LIVE-26-DISAGG'],
    description: 'Preserves 13-district livestock census and flags 26-district disaggregation as MISSING.',
  },
  {
    id: 'investment_industry',
    label: 'Investment & Industry',
    indicatorIds: ['IND-ECON-GDDP-CUR', 'IND-ECON-DEI'],
    description: 'Industrial & investment baseline indicators.',
  },
  {
    id: 'fiscal_performance',
    label: 'Fiscal Performance',
    indicatorIds: ['IND-ECON-GDDP-CUR'],
    description: 'Discloses missing district-level fiscal deficit and capex actuals.',
  },
  {
    id: 'infrastructure_intelligence',
    label: 'Infrastructure Intelligence',
    indicatorIds: ['IND-ECON-DEI', 'IND-POP-TOTAL'],
    description: 'Straight-line hub proximity & missing road/rail network disclosure.',
  },
  {
    id: 'scenario_2047_analysis',
    label: '2047 Scenario Analysis',
    indicatorIds: ['IND-ECON-GDDP-CUR', 'IND-ECON-PCI'],
    description: '2024–25 baseline context for 2047 scenario comparisons.',
  },
  {
    id: 'data_quality_coverage',
    label: 'Data Quality & Coverage',
    indicatorIds: ['IND-ECON-GDDP-CUR', 'IND-LIVE-26-DISAGG'],
    description: 'Availability vs reliability across canonical indicators & 680 vs 679 mandals.',
  },
];

export interface BiGeneratedReport {
  reportId: string;
  templateId: BiReportTemplateId;
  title: string;
  generatedAtUtc: string;
  datasetVersion: string;
  referencePeriod: string;
  userNotes: string;
  provenanceCounts: Record<UnifiedProvenanceClassification, number>;
  rows: CanonicalObservation[];
  limitations: string[];
}

export function aggregateObservationsSafely(
  observations: CanonicalObservation[],
  indicatorId: string
): { value: number | null; method: string; warning?: string } {
  const def = getCanonicalIndicator(indicatorId);
  if (!def) {
    return { value: null, method: 'unavailable', warning: `Unknown indicator "${indicatorId}".` };
  }
  if (def.permittedAggregations.includes('none_non_additive')) {
    return {
      value: null,
      method: 'blocked_non_additive',
      warning: `Indicator "${indicatorId}" (${def.unit}) is non-additive and cannot be summed.`,
    };
  }
  const numeric = observations
    .filter((o) => o.indicatorId === indicatorId && typeof o.value === 'number' && Number.isFinite(o.value))
    .map((o) => o.value as number);

  if (numeric.length === 0) {
    return { value: null, method: 'missing', warning: `No non-missing values for "${indicatorId}".` };
  }
  if (def.permittedAggregations.includes('sum')) {
    return {
      value: Number(numeric.reduce((s, v) => s + v, 0).toFixed(2)),
      method: 'sum',
    };
  }
  return {
    value: Number((numeric.reduce((s, v) => s + v, 0) / numeric.length).toFixed(2)),
    method: 'simple_mean',
  };
}

export function buildBiReport(options: {
  templateId: BiReportTemplateId;
  districtId?: string | 'all';
  referencePeriod?: string;
  provenance?: UnifiedProvenanceClassification[];
  userNotes?: string;
}): BiGeneratedReport {
  const template =
    BI_REPORT_TEMPLATES.find((t) => t.id === options.templateId) ?? BI_REPORT_TEMPLATES[0];
  const referencePeriod = options.referencePeriod ?? '2024-25';
  const rows: CanonicalObservation[] = [];

  for (const indId of template.indicatorIds) {
    const obs = defaultUnifiedDataService.getObservations({
      indicatorId: indId,
      administrativeUnitId:
        options.districtId && options.districtId !== 'all' ? options.districtId : undefined,
      referencePeriod,
      provenance: options.provenance,
    });
    rows.push(...obs);
  }

  const provenanceCounts: Record<UnifiedProvenanceClassification, number> = {
    OFFICIAL_VERIFIED: 0,
    OFFICIAL_UNVERIFIED: 0,
    ESTIMATED: 0,
    ILLUSTRATIVE: 0,
    MISSING: 0,
  };
  for (const r of rows) {
    provenanceCounts[r.provenanceClassification] += 1;
  }

  const qualitySummary = buildExecutiveDataQualitySummary();

  return {
    reportId: `BIRPT-${Date.now().toString(36)}`,
    templateId: template.id,
    title: template.label,
    generatedAtUtc: new Date().toISOString(),
    datasetVersion: qualitySummary.datasetVersion,
    referencePeriod,
    userNotes: (options.userNotes ?? '').trim(),
    provenanceCounts,
    rows,
    limitations: [
      qualitySummary.mandalDiscrepancyNote,
      'Report reflects internal analytical baselines; missing values remain null/MISSING.',
    ],
  };
}

function safeCsvCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? 'MISSING' : String(raw);
  const neutralized = /^[=+\-@\t\r]/.test(str.trim()) ? `'${str}` : str;
  return /[",\n\r]/.test(neutralized) ? `"${neutralized.replace(/"/g, '""')}"` : neutralized;
}

export function exportBiReportCsv(report: BiGeneratedReport): string {
  const metaHeader = `# Report: ${report.title} | Dataset: ${report.datasetVersion} | Period: ${report.referencePeriod} | Generated: ${report.generatedAtUtc}`;
  const cols = [
    'indicatorId',
    'administrativeUnitId',
    'administrativeLevel',
    'value',
    'unit',
    'referencePeriod',
    'provenanceClassification',
    'validationStatus',
    'sourceName',
    'datasetVersion',
  ];
  const lines = [
    metaHeader,
    cols.join(','),
    ...report.rows.map((r) =>
      [
        r.indicatorId,
        r.administrativeUnitId,
        r.administrativeLevel,
        r.value,
        r.unit,
        r.referencePeriod,
        r.provenanceClassification,
        r.validationStatus,
        r.sourceName,
        r.datasetVersion,
      ]
        .map(safeCsvCell)
        .join(',')
    ),
  ];
  return lines.join('\n');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function exportBiReportHtml(report: BiGeneratedReport): string {
  const rowsHtml = report.rows
    .slice(0, 200)
    .map(
      (r) =>
        `<tr><td>${escapeHtml(r.indicatorId)}</td><td>${escapeHtml(r.administrativeUnitId)}</td><td>${escapeHtml(r.value === null ? 'MISSING' : String(r.value))}</td><td>${escapeHtml(r.unit)}</td><td>${escapeHtml(r.referencePeriod)}</td><td>${escapeHtml(r.provenanceClassification)}</td></tr>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${escapeHtml(report.title)}</title>
<style>body{font-family:sans-serif;margin:24px;}table{border-collapse:collapse;width:100%;font-size:12px;}th,td{border:1px solid #cbd5e1;padding:6px;text-align:left;}</style>
</head>
<body>
<h1>${escapeHtml(report.title)}</h1>
<p><strong>Dataset:</strong> ${escapeHtml(report.datasetVersion)} | <strong>Period:</strong> ${escapeHtml(report.referencePeriod)} | <strong>Generated:</strong> ${escapeHtml(report.generatedAtUtc)}</p>
${report.userNotes ? `<p><strong>Notes:</strong> ${escapeHtml(report.userNotes)}</p>` : ''}
<table><thead><tr><th>Indicator</th><th>Admin Unit</th><th>Value</th><th>Unit</th><th>Period</th><th>Provenance</th></tr></thead>
<tbody>${rowsHtml}</tbody></table>
</body></html>`;
}

export const MAX_BI_BATCH_ITEMS = 50;

export interface BiBatchResult {
  batchId: string;
  executedAtUtc: string;
  requestedCount: number;
  succeededCount: number;
  failedCount: number;
  results: Array<{
    districtId: string;
    ridgeRmse: number | null;
    naiveRmse: number | null;
    status: 'ok' | 'error';
    error?: string;
  }>;
}

export function runBoundedBiBatch(
  analytics: ComputedDistrictAnalytics[],
  districtIds: string[]
): BiBatchResult {
  if (districtIds.length > MAX_BI_BATCH_ITEMS) {
    throw new Error(`Batch size (${districtIds.length}) exceeds MAX_BI_BATCH_ITEMS (${MAX_BI_BATCH_ITEMS}).`);
  }

  const results: BiBatchResult['results'] = [];
  let succeededCount = 0;
  let failedCount = 0;

  for (const rawId of districtIds) {
    const resolved = resolveCanonicalDistrictId(rawId);
    if (!resolved) {
      failedCount += 1;
      results.push({
        districtId: rawId,
        ridgeRmse: null,
        naiveRmse: null,
        status: 'error',
        error: `Unrecognized district identifier "${rawId}".`,
      });
      continue;
    }
    const evalRes = runRollingOriginForecastEvaluation(analytics, resolved, 'gddpCurrentCr');
    const ridge = evalRes.models.find((m) => m.modelName === 'Ridge Trend (L2=0.5)');
    const naive = evalRes.models.find((m) => m.modelName === 'Naive (Last Value)');
    succeededCount += 1;
    results.push({
      districtId: resolved,
      ridgeRmse: ridge?.rmse ?? null,
      naiveRmse: naive?.rmse ?? null,
      status: 'ok',
    });
  }

  return {
    batchId: `BIBATCH-${Date.now().toString(36)}`,
    executedAtUtc: new Date().toISOString(),
    requestedCount: districtIds.length,
    succeededCount,
    failedCount,
    results,
  };
}
