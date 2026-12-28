import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ComputedDistrictAnalytics } from '../../types/economic';
import type { UnifiedProvenanceClassification } from '../../data/unified/canonicalTypes';
import { CANONICAL_DISTRICTS_26 } from '../../data/unified/administrativeStandard';
import { CANONICAL_INDICATOR_REGISTRY } from '../../data/unified/indicatorRegistry';
import {
  buildExecutiveDataQualitySummary,
  buildExecutiveInsights,
  buildExecutiveKpiOverview,
  buildExecutiveTrendSeries,
  type ExecutiveFilterState,
} from '../../data/unified/executiveIntelligence';

interface ExecutiveIntelligencePanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}

const PROVENANCE_BADGE: Record<UnifiedProvenanceClassification, string> = {
  OFFICIAL_VERIFIED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  OFFICIAL_UNVERIFIED: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
  ESTIMATED: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  ILLUSTRATIVE: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  MISSING: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
};

export const ExecutiveIntelligencePanel: React.FC<ExecutiveIntelligencePanelProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
}) => {
  const [filters, setFilters] = useState<ExecutiveFilterState>({
    districtId: 'all',
    sector: 'all',
    indicatorId: 'all',
    referencePeriod: '2024-25',
    provenance: 'all',
  });

  const kpis = useMemo(() => buildExecutiveKpiOverview(analytics, filters), [analytics, filters]);
  const trendSeries = useMemo(
    () => buildExecutiveTrendSeries(analytics, filters.districtId),
    [analytics, filters.districtId]
  );
  const insights = useMemo(() => buildExecutiveInsights(analytics, filters), [analytics, filters]);
  const qualitySummary = useMemo(() => buildExecutiveDataQualitySummary(), []);

  return (
    <div className="space-y-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
      {/* Header + Unified Interactive Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Unified Executive Intelligence &amp; Provenance Scorecard
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Powered by Workstream B Canonical Registry ({qualitySummary.datasetVersion}) · Missing values preserved explicitly
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Filter by canonical district"
            value={filters.districtId}
            onChange={(e) => {
              const val = e.target.value;
              setFilters((f) => ({ ...f, districtId: val }));
              if (val !== 'all') onSelectDistrict(val);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
          >
            <option value="all">All 26 Districts (Statewide)</option>
            {CANONICAL_DISTRICTS_26.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by sector"
            value={filters.sector}
            onChange={(e) =>
              setFilters((f) => ({ ...f, sector: e.target.value as ExecutiveFilterState['sector'] }))
            }
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Sectors</option>
            <option value="agriculture">Agriculture</option>
            <option value="industry">Industry</option>
            <option value="services">Services</option>
          </select>

          <select
            aria-label="Filter by canonical indicator"
            value={filters.indicatorId}
            onChange={(e) => setFilters((f) => ({ ...f, indicatorId: e.target.value }))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Indicators</option>
            {CANONICAL_INDICATOR_REGISTRY.map((ind) => (
              <option key={ind.id} value={ind.id}>
                {ind.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by provenance"
            value={filters.provenance}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                provenance: e.target.value as ExecutiveFilterState['provenance'],
              }))
            }
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Provenance</option>
            <option value="OFFICIAL_VERIFIED">OFFICIAL_VERIFIED</option>
            <option value="OFFICIAL_UNVERIFIED">OFFICIAL_UNVERIFIED</option>
            <option value="ESTIMATED">ESTIMATED</option>
            <option value="ILLUSTRATIVE">ILLUSTRATIVE</option>
            <option value="MISSING">MISSING</option>
          </select>
        </div>
      </div>

      {/* 12-Indicator Executive KPI Grid */}
      {kpis.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center">
          No executive KPIs match the active filter combination.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map((kpi) => (
            <div
              key={kpi.id}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-1"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {kpi.label}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9px] font-semibold shrink-0 ${PROVENANCE_BADGE[kpi.provenance]}`}
                >
                  {kpi.provenance}
                </span>
              </div>
              <p
                className={`text-sm font-bold font-mono tabular-nums ${
                  kpi.isMissing
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {kpi.valueFormatted}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {kpi.unit} · {kpi.referencePeriod} · {kpi.sourceName}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Trend Chart + Insights & Data Quality */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 pt-2">
        <div className="xl:col-span-6 rounded-lg border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              GDDP Trajectory (2019–2024 Back-casted vs 2024–25 Baseline)
            </h3>
            <span className="text-[10px] text-amber-700 dark:text-amber-300 font-mono">
              ILLUSTRATIVE · INR Cr
            </span>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="observedOrBackcastGddpCr"
                  name="GDDP (INR Cr)"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 space-y-3">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Executive Analytical Insights (Descriptive — Non-Causal)
            </h3>
            <div className="space-y-2">
              {insights.map((ins) => (
                <div
                  key={ins.id}
                  className="text-[11px] border-l-2 border-blue-600 pl-2.5 space-y-0.5"
                >
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    {ins.title}{' '}
                    <span className="font-mono text-[10px] text-slate-500">
                      ({ins.supportingIndicator} · {ins.provenance})
                    </span>
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">{ins.ruleExplanation}</p>
                  <p className="text-slate-500 dark:text-slate-400 italic">{ins.limitation}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 text-[11px] space-y-1">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Data Availability vs Reliability ({qualitySummary.datasetVersion})
            </h3>
            <p className="text-slate-600 dark:text-slate-300">
              Indicators: <strong>{qualitySummary.availableIndicatorsCount}</strong> available,{' '}
              <strong>{qualitySummary.missingIndicatorsCount}</strong> missing · Observations:{' '}
              OFFICIAL_VERIFIED={qualitySummary.byProvenance.OFFICIAL_VERIFIED}, ESTIMATED=
              {qualitySummary.byProvenance.ESTIMATED}, ILLUSTRATIVE=
              {qualitySummary.byProvenance.ILLUSTRATIVE}, MISSING=
              {qualitySummary.byProvenance.MISSING}
            </p>
            <p className="text-slate-500 dark:text-slate-400">
              {qualitySummary.mandalDiscrepancyNote} (Selected district: {selectedDistrictId})
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
