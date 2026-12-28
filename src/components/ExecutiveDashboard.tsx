import React, { useEffect, useMemo, useState } from 'react';
import { authFetch } from '../lib/authFetch';
import { Phase6CommandScorecardPanel } from './phase6/Phase6CommandScorecardPanel';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpDown,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Play,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  ActiveModule,
  ComputedDistrictAnalytics,
  DeiWeights,
  RegionName,
} from '../types/economic';
import {
  DEFAULT_DEI_WEIGHTS,
  EQUAL_DEI_WEIGHTS,
  INDUSTRIAL_FOCUS_WEIGHTS,
  formatInr,
  formatInrCrore,
} from '../utils/analytics';
import { POWER_BI_DAX_MEASURES } from '../data/apSupplemental';
import { useDataQualityScorecard } from '../hooks/useDataQualityScorecard';
import { useDistrictSpatialContext } from '../hooks/useSpatialContext';
import { SpatialContextStrip } from './gis/SpatialContextStrip';
import { ExecutiveIntelligencePanel } from './executive/ExecutiveIntelligencePanel';

interface ExecutiveDashboardProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  weights: DeiWeights;
  onChangeWeights: (w: DeiWeights) => void;
  onNavigate: (module: ActiveModule) => void;
}

type SortKey = 'rank' | 'name' | 'gddp' | 'pci' | 'growth' | 'dei' | 'diversification';

interface LiveAsyncJob {
  id: string;
  type: 'monte-carlo-batch' | 'ml-retrain' | 'bi-refresh';
  label: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progressPct: number;
  stage: string;
  createdAt: string;
  updatedAt: string;
  durationMs?: number;
  summary?: string;
  error?: string;
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  weights,
  onChangeWeights,
  onNavigate,
}) => {
  const [regionFilter, setRegionFilter] = useState<'All' | RegionName>('All');
  const [priceBasis, setPriceBasis] = useState<'current' | 'constant'>('current');
  const [weightPreset, setWeightPreset] = useState<'proposed' | 'equal' | 'industrial' | 'custom'>('proposed');
  const [showWeightEditor, setShowWeightEditor] = useState(false);
  const [showJobRunner, setShowJobRunner] = useState(false);
  const [liveJobs, setLiveJobs] = useState<LiveAsyncJob[]>([]);
  const [jobSubmitting, setJobSubmitting] = useState<string | null>(null);
  const [jobError, setJobError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('rank');
  const [sortAsc, setSortAsc] = useState(true);
  const [activeBiTab, setActiveBiTab] = useState<'dax' | 'feeds' | 'schema'>('dax');
  const [copiedDaxId, setCopiedDaxId] = useState<string | null>(null);
  const [exportingKey, setExportingKey] = useState<string | null>(null);

  // Connect to real server-authoritative SSE event stream when Compute Jobs panel is open
  useEffect(() => {
    if (!showJobRunner) return;
    const es = new EventSource('/api/v1/events/stream');

    const handleSnapshot = (evt: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(evt.data) as { jobs?: LiveAsyncJob[] };
        if (Array.isArray(parsed.jobs)) {
          setLiveJobs(parsed.jobs.slice(0, 12));
        }
      } catch {
        // ignore malformed event
      }
    };

    const handleJobEvent = (evt: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(evt.data) as { job?: LiveAsyncJob };
        const incoming = parsed.job;
        if (!incoming) return;
        // Idempotent reconciliation by job ID
        setLiveJobs((prev) => {
          const exists = prev.some((j) => j.id === incoming.id);
          if (exists) {
            return prev.map((j) => (j.id === incoming.id ? incoming : j));
          }
          return [incoming, ...prev].slice(0, 12);
        });
      } catch {
        // ignore malformed event
      }
    };

    es.addEventListener('snapshot', handleSnapshot as EventListener);
    es.addEventListener('job', handleJobEvent as EventListener);

    return () => {
      es.removeEventListener('snapshot', handleSnapshot as EventListener);
      es.removeEventListener('job', handleJobEvent as EventListener);
      es.close();
    };
  }, [showJobRunner]);

  const filtered = useMemo(() => {
    return analytics.filter((item) => {
      const matchesRegion = regionFilter === 'All' || item.district.region === regionFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.district.name.toLowerCase().includes(q) ||
        item.district.headquarters.toLowerCase().includes(q) ||
        item.district.corridorTag.toLowerCase().includes(q);
      return matchesRegion && matchesSearch;
    });
  }, [analytics, regionFilter, searchQuery]);

  const sortedRows = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'rank') cmp = a.rank - b.rank;
      else if (sortKey === 'name') cmp = a.district.name.localeCompare(b.district.name);
      else if (sortKey === 'gddp') {
        const va = priceBasis === 'current' ? a.district.gddpCurrentCr : a.district.gddpConstantCr;
        const vb = priceBasis === 'current' ? b.district.gddpCurrentCr : b.district.gddpConstantCr;
        cmp = va - vb;
      } else if (sortKey === 'pci') cmp = a.district.perCapitaIncomeRs - b.district.perCapitaIncomeRs;
      else if (sortKey === 'growth') cmp = a.district.realGrowthPct - b.district.realGrowthPct;
      else if (sortKey === 'dei') cmp = a.deiScore - b.deiScore;
      else if (sortKey === 'diversification') cmp = a.diversificationScore - b.diversificationScore;
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sortKey, sortAsc, priceBasis]);

  const selected = useMemo(
    () => analytics.find((a) => a.district.id === selectedDistrictId) ?? analytics[0],
    [analytics, selectedDistrictId]
  );

  // Aggregate KPIs for active filter
  const kpis = useMemo(() => {
    const list = filtered.length > 0 ? filtered : analytics;
    const totalGddp = list.reduce(
      (sum, item) => sum + (priceBasis === 'current' ? item.district.gddpCurrentCr : item.district.gddpConstantCr),
      0
    );
    const totalPop = list.reduce((sum, item) => sum + item.district.populationLakhs, 0);
    const weightedPci =
      totalPop > 0
        ? list.reduce((sum, item) => sum + item.district.perCapitaIncomeRs * item.district.populationLakhs, 0) /
          totalPop
        : 0;
    const avgGrowth = list.reduce((sum, item) => sum + item.district.realGrowthPct, 0) / list.length;
    const avgDei = list.reduce((sum, item) => sum + item.deiScore, 0) / list.length;
    const topDistrict = [...list].sort((a, b) => b.deiScore - a.deiScore)[0];
    return {
      count: list.length,
      totalGddp,
      weightedPci,
      avgGrowth,
      avgDei,
      topDistrict,
    };
  }, [filtered, analytics, priceBasis]);

  // Top 12 districts chart data
  const topChartData = useMemo(() => {
    return [...filtered]
      .sort((a, b) => b.deiScore - a.deiScore)
      .slice(0, 12)
      .map((item) => ({
        id: item.district.id,
        name: item.district.name.replace('Sri Potti Sriramulu ', 'SPSR ').replace('Dr. B.R. Ambedkar ', ''),
        dei: item.deiScore,
        gddp: priceBasis === 'current' ? item.district.gddpCurrentCr : item.district.gddpConstantCr,
        growth: item.district.realGrowthPct,
      }));
  }, [filtered, priceBasis]);

  // Regional Sector Structure Chart
  const regionalStructure = useMemo(() => {
    const regions: RegionName[] = ['North Andhra', 'Coastal Andhra', 'Rayalaseema'];
    return regions.map((reg) => {
      const items = analytics.filter((a) => a.district.region === reg);
      const count = items.length || 1;
      return {
        region: reg,
        Agriculture: Number((items.reduce((s, x) => s + x.district.agricultureSharePct, 0) / count).toFixed(1)),
        Industry: Number((items.reduce((s, x) => s + x.district.industrySharePct, 0) / count).toFixed(1)),
        Services: Number((items.reduce((s, x) => s + x.district.servicesSharePct, 0) / count).toFixed(1)),
      };
    });
  }, [analytics]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'rank' || key === 'name');
    }
  };

  const applyPreset = (preset: 'proposed' | 'equal' | 'industrial') => {
    setWeightPreset(preset);
    if (preset === 'proposed') onChangeWeights(DEFAULT_DEI_WEIGHTS);
    else if (preset === 'equal') onChangeWeights(EQUAL_DEI_WEIGHTS);
    else onChangeWeights(INDUSTRIAL_FOCUS_WEIGHTS);
  };

  const handleWeightSlider = (key: keyof DeiWeights, val: number) => {
    setWeightPreset('custom');
    onChangeWeights({ ...weights, [key]: val });
  };

  const handleExportCsv = () => {
    const headers = [
      'Rank',
      'District',
      'Region',
      'GDDP_Current_Cr',
      'GDDP_Constant_Cr',
      'PerCapitaIncome_Rs',
      'RealGrowth_Pct',
      'Agri_Pct',
      'Industry_Pct',
      'Services_Pct',
      'DEI_Score',
      'Class',
      'Diversification',
      'RiskScore',
    ];
    const lines = sortedRows.map((r) =>
      [
        r.rank,
        `"${r.district.name}"`,
        `"${r.district.region}"`,
        r.district.gddpCurrentCr,
        r.district.gddpConstantCr,
        r.district.perCapitaIncomeRs,
        r.district.realGrowthPct,
        r.district.agricultureSharePct,
        r.district.industrySharePct,
        r.district.servicesSharePct,
        r.deiScore,
        r.devClass,
        r.diversificationScore,
        r.compositeRiskScore,
      ].join(',')
    );
    const blob = new Blob([[headers.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-economic-intelligence-districts-${priceBasis}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyDax = (id: string, formula: string) => {
    navigator.clipboard?.writeText(formula);
    setCopiedDaxId(id);
    setTimeout(() => setCopiedDaxId(null), 1600);
  };

  const triggerDownload = async (endpoint: string, filename: string, key: string) => {
    setExportingKey(key);
    try {
      const resp = await authFetch(endpoint);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // handled gracefully by keeping button interactive
    } finally {
      setExportingKey(null);
    }
  };

  const launchAsyncJob = async (
    type: 'monte-carlo-batch' | 'ml-retrain' | 'bi-refresh'
  ) => {
    setJobSubmitting(type);
    setJobError(null);
    try {
      const body =
        type === 'monte-carlo-batch'
          ? {
              type,
              districtId: selectedDistrictId,
              sectorId: 'manufacturing',
              iterations: 4000,
              seed: 2026,
            }
          : type === 'ml-retrain'
          ? { type, kClusters: 4, cvFolds: 4, seed: 2026 }
          : { type };
      const resp = await authFetch('/api/v1/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = (await resp.json().catch(() => ({}))) as { error?: string; job?: LiveAsyncJob };
      if (!resp.ok) {
        throw new Error(payload.error || `Failed to start job (HTTP ${resp.status})`);
      }
      if (payload.job) {
        const created = payload.job;
        setLiveJobs((prev) => (prev.some((j) => j.id === created.id) ? prev : [created, ...prev].slice(0, 12)));
      }
    } catch (err: unknown) {
      setJobError(err instanceof Error ? err.message : 'Unable to start compute job.');
    } finally {
      setJobSubmitting(null);
    }
  };

  const { context: spatialContext } = useDistrictSpatialContext(selectedDistrictId, analytics);
  const { scorecard } = useDataQualityScorecard();

  return (
    <div className="space-y-6">
      <SpatialContextStrip context={spatialContext} workspaceFocus="executive" />
      {/* Header & Slicer Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Executive Power BI Layer · Chapters 14, 16, 17 &amp; 43–45 · 2024–25 Analytical Baseline
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Andhra Pradesh District Economic Executive Dashboard
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold border border-amber-200 dark:border-amber-800">
              Classification: ILLUSTRATIVE BASELINE
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              Data Quality Score: <strong className="text-slate-700 dark:text-slate-200">{scorecard.overallScore}/100</strong> · PCI Mismatches: 25/26 · Mandals: 680 vs 679 official · 2019 Livestock: 14.07M vs 10.82M DAHD
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Region Slicer */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            {(['All', 'North Andhra', 'Coastal Andhra', 'Rayalaseema'] as const).map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setRegionFilter(reg)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  regionFilter === reg
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {reg === 'All' ? 'All 26 Districts' : reg}
              </button>
            ))}
          </div>

          {/* Price Basis Toggle */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setPriceBasis('current')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                priceBasis === 'current'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Current Prices
            </button>
            <button
              type="button"
              onClick={() => setPriceBasis('constant')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                priceBasis === 'constant'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Constant (2011–12)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowWeightEditor((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            DEI Weights
          </button>

          <button
            type="button"
            onClick={() => setShowJobRunner((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showJobRunner
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Async Compute
          </button>
        </div>
      </div>

      {/* On-Demand Server-Authoritative Async Compute & Live SSE Job Runner */}
      {showJobRunner && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Server-Side Async Compute Queue (Live SSE Broadcast)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Trigger heavy batch simulations, full Phase 4 ML retraining, or SHA-256 Power BI snapshots with real-time server progress.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={jobSubmitting !== null}
                onClick={() => launchAsyncJob('monte-carlo-batch')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                {jobSubmitting === 'monte-carlo-batch'
                  ? 'Starting...'
                  : `4,000-Trial Monte Carlo (${selected.district.code})`}
              </button>
              <button
                type="button"
                disabled={jobSubmitting !== null}
                onClick={() => launchAsyncJob('ml-retrain')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                {jobSubmitting === 'ml-retrain' ? 'Starting...' : 'Retrain Phase 4 ML'}
              </button>
              <button
                type="button"
                disabled={jobSubmitting !== null}
                onClick={() => launchAsyncJob('bi-refresh')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                {jobSubmitting === 'bi-refresh' ? 'Starting...' : 'Refresh Power BI Snapshot'}
              </button>
            </div>
          </div>

          {jobError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-800 dark:text-red-200">
              {jobError}
            </div>
          )}

          {liveJobs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No compute jobs have been submitted in this server session yet. Select any action above to run an asynchronous task.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {liveJobs.slice(0, 6).map((job) => (
                <div
                  key={job.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {job.label}
                    </p>
                    <span
                      className={`font-mono text-[11px] uppercase shrink-0 ${
                        job.status === 'completed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : job.status === 'failed'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-blue-700 dark:text-blue-400'
                      }`}
                    >
                      {job.status} · {job.progressPct}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        job.status === 'failed'
                          ? 'bg-red-600'
                          : job.status === 'completed'
                          ? 'bg-emerald-600'
                          : 'bg-blue-700'
                      }`}
                      style={{ width: `${job.progressPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {job.summary || job.error || job.stage}
                    {typeof job.durationMs === 'number' ? ` (${job.durationMs} ms)` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Collapsible DEI Sensitivity Weighting Panel (Chapter 14.5–14.6) */}
      {showWeightEditor && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                District Economic Development Index (DEI) Sensitivity Controls
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Test alternative Chapter 14 weighting frameworks. Rankings and SHAP attributions recompute live across all 26 districts.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
              {(
                [
                  { id: 'proposed', label: 'Proposed (Ch. 14)' },
                  { id: 'equal', label: 'Equal (16.7%)' },
                  { id: 'industrial', label: 'Industrial Focus' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    weightPreset === p.id
                      ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 pt-4">
            {(
              [
                { key: 'economic', label: 'Economic Output' },
                { key: 'agriculture', label: 'Agri & Livestock' },
                { key: 'industrial', label: 'Industrial Base' },
                { key: 'humanDev', label: 'Human Dev' },
                { key: 'infrastructure', label: 'Infrastructure' },
                { key: 'marketAccess', label: 'Market Access' },
              ] as const
            ).map(({ key, label }) => {
              const totalW =
                weights.economic +
                weights.agriculture +
                weights.industrial +
                weights.humanDev +
                weights.infrastructure +
                weights.marketAccess;
              const pct = totalW > 0 ? Math.round((weights[key] / totalW) * 100) : 0;
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300 font-medium">{label}</span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100 font-semibold">
                      {pct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.45}
                    step={0.01}
                    value={weights[key]}
                    onChange={(e) => handleWeightSlider(key, parseFloat(e.target.value))}
                    className="w-full accent-blue-700 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ExecutiveIntelligencePanel
        analytics={analytics}
        selectedDistrictId={selectedDistrictId}
        onSelectDistrict={onSelectDistrict}
      />

      {/* 4-Column Full-Width KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Aggregate GDDP · {priceBasis === 'current' ? 'Current Prices' : 'Constant 2011–12'}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(kpis.totalGddp)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {kpis.count} districts in scope · Calibrated DES baseline
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Weighted Per Capita Income
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInr(kpis.weightedPci)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Population-weighted NDDP/capita · INR per annum
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Mean Real Economic Growth
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            +{kpis.avgGrowth.toFixed(2)}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Annual real expansion · Constant-price basis
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Leading District by Composite DEI
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
            {kpis.topDistrict.district.name}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            DEI {kpis.topDistrict.deiScore} / 100 · Mean {kpis.avgDei.toFixed(1)}
          </p>
        </div>
      </div>

      {/* Primary Analytical Split: Left Charts (8 cols) + Right District Profile & BI Spec (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {/* DEI Ranking Bar Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  District Economic Development Index (Top 12 in Scope)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any district bar to inspect its 6-dimension scorecard and propagate selection across modules
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Scale: 0–100 · Research Index
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topChartData} margin={{ top: 8, right: 12, left: -12, bottom: 38 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    angle={-28}
                    textAnchor="end"
                    interval={0}
                    height={54}
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => [`${value} / 100`, 'DEI Score']}
                  />
                  <Bar
                    dataKey="dei"
                    radius={[4, 4, 0, 0]}
                    cursor="pointer"
                    onClick={(barData) => {
                      if (barData && barData.id) onSelectDistrict(String(barData.id));
                    }}
                  >
                    {topChartData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={entry.id === selectedDistrictId ? '#1d4ed8' : '#64748b'}
                        fillOpacity={entry.id === selectedDistrictId ? 1 : 0.72}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Regional Sectoral Structure */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Regional Economic Structure (Sectoral GVA Contribution %)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Average Primary, Secondary, and Tertiary GVA composition across AP macro-regions
                </p>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">Chapter 17 · GVA Shares</span>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionalStructure} layout="vertical" margin={{ top: 4, right: 20, left: 24, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis type="category" dataKey="region" width={108} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Agriculture" stackId="a" fill="#059669" />
                  <Bar dataKey="Industry" stackId="a" fill="#1d4ed8" />
                  <Bar dataKey="Services" stackId="a" fill="#64748b" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right Column: Selected District Scorecard + Power BI DAX/Schema */}
        <div className="xl:col-span-4 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selected.district.code} · {selected.district.region} · {selected.devClass}
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-slate-50">
                  {selected.district.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  HQ: {selected.district.headquarters} · {selected.district.mandals} Mandals · Predecessor: {selected.district.predecessor13}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">State Rank</p>
                <p className="text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                  #{selected.rank}/26
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 py-4 border-b border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">GDDP ({priceBasis})</span>
                <span className="font-mono tabular-nums font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {formatInrCrore(
                    priceBasis === 'current' ? selected.district.gddpCurrentCr : selected.district.gddpConstantCr
                  )}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Per Capita Income</span>
                <span className="font-mono tabular-nums font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {formatInr(selected.district.perCapitaIncomeRs)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Diversification (1-HHI*)</span>
                <span className="font-mono tabular-nums font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {selected.diversificationScore}/100 (HHI {selected.hhi})
                </span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Risk Classification</span>
                <span
                  className={`font-semibold text-sm ${
                    selected.riskLevel === 'Low'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : selected.riskLevel === 'Medium'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {selected.riskLevel} ({selected.compositeRiskScore})
                </span>
              </div>
            </div>

            {/* 6 Dimension Breakdown */}
            <div className="py-4 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                6-Dimension DEI Breakdown (Composite: {selected.deiScore})
              </p>
              {(
                [
                  { label: 'Economic Performance', val: selected.dimScores.economic },
                  { label: 'Agriculture & Livestock', val: selected.dimScores.agriculture },
                  { label: 'Industrial & MSME', val: selected.dimScores.industrial },
                  { label: 'Human Development', val: selected.dimScores.humanDev },
                  { label: 'Infrastructure', val: selected.dimScores.infrastructure },
                  { label: 'Market & Port Access', val: selected.dimScores.marketAccess },
                ] as const
              ).map((dim) => (
                <div key={dim.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">{dim.label}</span>
                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {dim.val}
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
                      style={{ width: `${Math.min(100, dim.val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('gis')}
                className="flex-1 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap"
              >
                Inspect in GIS Map
              </button>
              <button
                type="button"
                onClick={() => onNavigate('digital-twin')}
                className="flex-1 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Simulate 2047 Twin
              </button>
            </div>
          </div>

          {/* Power BI DAX, Live REST Feeds & Star Schema Explorer (Chapters 43–45) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Power BI Semantic Layer
              </h2>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-950 rounded-md">
                {(
                  [
                    { id: 'dax', label: 'DAX' },
                    { id: 'feeds', label: 'Live Feeds' },
                    { id: 'schema', label: 'Schema' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveBiTab(tab.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                      activeBiTab === tab.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {activeBiTab === 'dax' ? (
              <div className="mt-3 space-y-3">
                {POWER_BI_DAX_MEASURES.map((m) => (
                  <div key={m.id} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {m.name} · <span className="font-normal text-slate-500">{m.category}</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => copyDax(m.id, m.formula)}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                        title="Copy DAX measure"
                      >
                        {copiedDaxId === m.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <pre className="mt-1.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 text-[11px] font-mono text-slate-700 dark:text-slate-300 overflow-x-auto leading-relaxed">
                      {m.formula}
                    </pre>
                  </div>
                ))}
              </div>
            ) : activeBiTab === 'feeds' ? (
              <div className="mt-3 space-y-3 text-xs">
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Connect Power BI Desktop directly to these live zero-SQL Star Schema endpoints or download formatted executive packages:
                </p>
                <div className="space-y-1.5">
                  {[
                    { id: 'feed-model', label: 'Star Schema JSON', path: '/api/v1/bi/semantic-model' },
                    { id: 'feed-fact', label: 'Fact Economy (CSV)', path: '/api/v1/bi/tables/fact_district_economy?format=csv' },
                    { id: 'feed-lvs', label: 'Livestock 13-Dist (CSV)', path: '/api/v1/bi/tables/fact_livestock_13?format=csv' },
                  ].map((feed) => (
                    <div
                      key={feed.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 dark:text-slate-200">{feed.label}</p>
                        <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {feed.path}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyDax(feed.id, `${window.location.origin}${feed.path}`)}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                        title="Copy full feed URL"
                      >
                        {copiedDaxId === feed.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={exportingKey !== null}
                    onClick={() =>
                      triggerDownload(
                        `/api/v1/export/brief.pdf?districtId=${encodeURIComponent(selected.district.id)}`,
                        `ap-economic-brief-${selected.district.id}.pdf`,
                        'pdf'
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-700 text-white font-medium hover:bg-blue-800 disabled:opacity-60 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    {exportingKey === 'pdf' ? 'Generating PDF...' : `PDF Brief (${selected.district.code})`}
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={exportingKey !== null}
                      onClick={() =>
                        triggerDownload(
                          `/api/v1/export/workbook.xlsx?region=${encodeURIComponent(regionFilter)}`,
                          `ap-economic-intelligence-${regionFilter.toLowerCase().replace(/\s+/g, '-')}.xlsx`,
                          'xlsx'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      {exportingKey === 'xlsx' ? 'Building...' : 'Excel (.xlsx)'}
                    </button>
                    <button
                      type="button"
                      disabled={exportingKey !== null}
                      onClick={() =>
                        triggerDownload(
                          '/api/v1/bi/powerbi-template.m',
                          'ap-economic-intelligence-powerbi.m',
                          'pbi'
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {exportingKey === 'pbi' ? 'Building...' : 'Power Query (.m)'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-3 text-xs">
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Live Firebase Firestore document collections with role-based security rules (Analyst / Admin) and Power BI Star Schema export parity:
                </p>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 font-mono text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
                  <p className="font-semibold text-blue-700 dark:text-blue-400">Analytical &amp; Governance Collections</p>
                  <p>• /districtOverrides/{'{districtId}'} (Admin-verified official GDDP/PCI)</p>
                  <p>• /datasetUploads/{'{uploadId}'} (SHA-256 provenance manifests)</p>
                  <p>• /scenarios/{'{scenarioId}'} (Owner-scoped 2034/2047 Digital Twin runs)</p>
                  <p>• /riskReviews/{'{reviewId}'} (Analyst sign-off &amp; terminal lock)</p>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 pt-2">Identity &amp; Access Control</p>
                  <p>• /userProfiles/{'{uid}'} · /admins/{'{uid}'} (Firebase Auth RBAC)</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* High-Density 26-District Comparison Data Grid */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              District Economic Benchmark Matrix ({sortedRows.length} Districts)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click column headers to sort · Select any row to set active district context
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter districts or corridors..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 w-56"
              />
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              disabled={exportingKey !== null}
              onClick={() =>
                triggerDownload(
                  `/api/v1/export/workbook.xlsx?region=${encodeURIComponent(regionFilter)}`,
                  `ap-economic-intelligence-${regionFilter.toLowerCase().replace(/\s+/g, '-')}.xlsx`,
                  'table-xlsx'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              {exportingKey === 'table-xlsx' ? 'Exporting...' : 'Excel (.xlsx)'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4">
                  <button type="button" onClick={() => handleSort('rank')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                    Rank <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">
                  <button type="button" onClick={() => handleSort('name')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                    District <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">Region</th>
                <th className="py-3 px-4 text-right">
                  <button type="button" onClick={() => handleSort('gddp')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                    GDDP ({priceBasis === 'current' ? 'Curr.' : 'Const.'}) <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button type="button" onClick={() => handleSort('pci')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                    Per Capita <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button type="button" onClick={() => handleSort('growth')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                    Real Growth <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">Agri / Ind / Serv</th>
                <th className="py-3 px-4 text-right">
                  <button type="button" onClick={() => handleSort('dei')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                    DEI Score <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button type="button" onClick={() => handleSort('diversification')} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
                    Diversification <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-4">Class</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No districts match &ldquo;{searchQuery}&rdquo;. Clear the search filter to view all 26 districts.
                  </td>
                </tr>
              ) : (
                sortedRows.map((row) => {
                  const isSel = row.district.id === selectedDistrictId;
                  const gddpVal =
                    priceBasis === 'current' ? row.district.gddpCurrentCr : row.district.gddpConstantCr;
                  return (
                    <tr
                      key={row.district.id}
                      onClick={() => onSelectDistrict(row.district.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        #{row.rank}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                        {row.district.name}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">
                        {row.district.region}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatInrCrore(gddpVal)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatInr(row.district.perCapitaIncomeRs)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                        +{row.district.realGrowthPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {row.district.agricultureSharePct.toFixed(0)} / {row.district.industrySharePct.toFixed(0)} /{' '}
                        {row.district.servicesSharePct.toFixed(0)}%
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                        {row.deiScore.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.diversificationScore.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {row.devClass}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Phase6CommandScorecardPanel />
    </div>
  );
};
