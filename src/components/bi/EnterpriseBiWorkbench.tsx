import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Play } from 'lucide-react';
import type { ComputedDistrictAnalytics } from '../../types/economic';
import { CANONICAL_DISTRICTS_26 } from '../../data/unified/administrativeStandard';
import {
  BI_REPORT_TEMPLATES,
  buildBiReport,
  exportBiReportCsv,
  exportBiReportHtml,
  runBoundedBiBatch,
  type BiBatchResult,
  type BiReportTemplateId,
} from '../../data/unified/biAnalyticsEngine';
import { buildExecutiveDataQualitySummary } from '../../data/unified/executiveIntelligence';

interface EnterpriseBiWorkbenchProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
}

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const EnterpriseBiWorkbench: React.FC<EnterpriseBiWorkbenchProps> = ({
  analytics,
  selectedDistrictId,
}) => {
  const [templateId, setTemplateId] = useState<BiReportTemplateId>('state_economic_performance');
  const [districtScope, setDistrictScope] = useState<string>('all');
  const [userNotes, setUserNotes] = useState<string>('');
  const [batchResult, setBatchResult] = useState<BiBatchResult | null>(null);

  const report = useMemo(
    () =>
      buildBiReport({
        templateId,
        districtId: districtScope,
        referencePeriod: '2024-25',
        userNotes,
      }),
    [templateId, districtScope, userNotes]
  );

  const qualitySummary = useMemo(() => buildExecutiveDataQualitySummary(), []);

  const chartData = useMemo(
    () =>
      analytics.slice(0, 12).map((a) => ({
        name: a.district.code.replace('AP-', ''),
        agri: a.district.agricultureSharePct,
        industry: a.district.industrySharePct,
        services: a.district.servicesSharePct,
        dei: a.deiScore,
        risk: a.compositeRiskScore,
      })),
    [analytics]
  );

  const handleRunBatch = () => {
    const ids = analytics.map((a) => a.district.id);
    setBatchResult(runBoundedBiBatch(analytics, ids));
  };

  return (
    <div className="space-y-5">
      {/* Interactive Report Builder */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Unified BI Report Builder &amp; Semantic Layer ({report.datasetVersion})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Generates provenance-preserving CSV, JSON, and Print-HTML reports from Canonical Observations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  `ap-bi-${report.templateId}.csv`,
                  exportBiReportCsv(report),
                  'text/csv;charset=utf-8;'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  `ap-bi-${report.templateId}.json`,
                  JSON.stringify(report, null, 2),
                  'application/json;charset=utf-8;'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" /> JSON
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  `ap-bi-${report.templateId}.html`,
                  exportBiReportHtml(report),
                  'text/html;charset=utf-8;'
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" /> Print HTML
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <select
            aria-label="Report template"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value as BiReportTemplateId)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            {BI_REPORT_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Report district scope"
            value={districtScope}
            onChange={(e) => setDistrictScope(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="all">All Districts (Statewide)</option>
            <option value={selectedDistrictId}>Active District ({selectedDistrictId})</option>
            {CANONICAL_DISTRICTS_26.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            aria-label="Explanatory report notes"
            placeholder="Optional explanatory note..."
            value={userNotes}
            onChange={(e) => setUserNotes(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>

        <div className="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap gap-3">
          <span>Rows in Preview: <strong>{report.rows.length}</strong></span>
          <span>ILLUSTRATIVE: {report.provenanceCounts.ILLUSTRATIVE}</span>
          <span>ESTIMATED: {report.provenanceCounts.ESTIMATED}</span>
          <span>MISSING: {report.provenanceCounts.MISSING}</span>
          <span>{qualitySummary.mandalDiscrepancyNote}</span>
        </div>
      </div>

      {/* BI Charts + Bounded Batch Runner */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
            Sectoral GVA Composition (% GVA · Illustrative 2024–25)
          </p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="agri" stackId="a" fill="#059669" name="Agriculture %" />
                <Bar dataKey="industry" stackId="a" fill="#2563eb" name="Industry %" />
                <Bar dataKey="services" stackId="a" fill="#7c3aed" name="Services %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              DEI vs Composite Risk &amp; Bounded Batch Forecast Evaluation
            </p>
            <button
              type="button"
              onClick={handleRunBatch}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
            >
              <Play className="w-3 h-3" /> Run 26-District Batch
            </button>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" dataKey="dei" name="DEI" tick={{ fontSize: 10 }} />
                <YAxis type="number" dataKey="risk" name="Risk" tick={{ fontSize: 10 }} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                <Scatter name="Districts" data={chartData} fill="#d97706" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          {batchResult && (
            <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
              Batch {batchResult.batchId}: {batchResult.succeededCount}/{batchResult.requestedCount} succeeded, {batchResult.failedCount} failed.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
