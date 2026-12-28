import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileText, Plus, X } from 'lucide-react';
import type { ActiveModule, ComputedDistrictAnalytics } from '../types/economic';
import { AP_DISTRICTS } from '../data/apDistricts';
import {
  formatInr,
  formatInrCrore,
  simulateDistrictDigitalTwin,
} from '../utils/analytics';
import { runClassificationAndShap } from '../ml/index';
import { Phase6DomainExplorerPanel } from './phase6/Phase6DomainExplorerPanel';
import { useDistrictSpatialContext } from '../hooks/useSpatialContext';
import { SpatialContextStrip } from './gis/SpatialContextStrip';
import { DistrictComparatorWorkbench } from './comparator/DistrictComparatorWorkbench';
import { defaultSpatialIntelligenceService } from '../gis/spatialIntelligenceService';
import { MAX_COMPARED_DISTRICTS, MIN_COMPARED_DISTRICTS } from '../data/unified/districtComparator';
import { WaterIrrigationPanel } from './WaterIrrigationPanel';

interface DistrictComparisonModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onNavigate: (module: ActiveModule) => void;
}

const COMPARE_COLORS = ['#1d4ed8', '#059669', '#d97706', '#7c3aed', '#db2777'] as const;

const COMPARISON_PRESETS: Array<{ id: string; label: string; ids: string[] }> = [
  {
    id: 'industrial',
    label: 'Industrial Corridors',
    ids: ['visakhapatnam', 'tirupati', 'ntr', 'nellore'],
  },
  {
    id: 'delta',
    label: 'Coastal Delta Hubs',
    ids: ['east-godavari', 'kakinada', 'krishna', 'guntur'],
  },
  {
    id: 'rayalaseema',
    label: 'Rayalaseema Growth',
    ids: ['tirupati', 'ananthapuramu', 'kurnool', 'ysr-kadapa'],
  },
  {
    id: 'priority',
    label: 'Priority Convergence',
    ids: ['alluri-sitharama-raju', 'parvathipuram-manyam', 'srikakulam', 'vizianagaram'],
  },
];

export const DistrictComparisonModule: React.FC<DistrictComparisonModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  onNavigate,
}) => {
  const [viewMode, setViewMode] = useState<'compare' | 'water'>('compare');
  const [basinHandoffNote, setBasinHandoffNote] = useState<string | null>(null);
  const [comparedIds, setComparedIds] = useState<string[]>(() => {
    const base = ['visakhapatnam', 'tirupati', 'ntr', 'ananthapuramu'];
    if (selectedDistrictId && !base.includes(selectedDistrictId)) {
      return [selectedDistrictId, ...base.slice(0, 3)];
    }
    return base;
  });
  const [addDistrictId, setAddDistrictId] = useState<string>('kakinada');

  const handleCompareTopBasinDistricts = (districtIds: string[], presetLabel: string) => {
    if (districtIds.length >= 2) {
      setComparedIds(districtIds.slice(0, MAX_COMPARED_DISTRICTS));
      setBasinHandoffNote(presetLabel);
      setViewMode('compare');
    }
  };

  const comparedItems = useMemo(
    () =>
      comparedIds
        .map((id) => analytics.find((a) => a.district.id === id))
        .filter((x): x is ComputedDistrictAnalytics => Boolean(x)),
    [analytics, comparedIds]
  );

  // Phase 4 Permutation SHAP attributions (computed once per analytics dataset)
  const shapByDistrict = useMemo(() => {
    const clf = runClassificationAndShap(analytics, 4, 2026);
    return clf.districtShap;
  }, [analytics]);

  // 6-Dimension Radar Data
  const radarData = useMemo(() => {
    const dims: Array<{ key: keyof ComputedDistrictAnalytics['dimScores']; label: string }> = [
      { key: 'economic', label: 'Economic Output' },
      { key: 'agriculture', label: 'Agri & Livestock' },
      { key: 'industrial', label: 'Industrial Base' },
      { key: 'humanDev', label: 'Human Dev' },
      { key: 'infrastructure', label: 'Infrastructure' },
      { key: 'marketAccess', label: 'Market Access' },
    ];
    return dims.map((dim) => {
      const row: Record<string, string | number> = { dimension: dim.label };
      for (const item of comparedItems) {
        row[item.district.id] = item.dimScores[dim.key];
      }
      return row;
    });
  }, [comparedItems]);

  // 2019-2047 Baseline Digital Twin Comparison Series
  const twinComparisons = useMemo(() => {
    const runs = comparedItems.map((item) => ({
      item,
      twin: simulateDistrictDigitalTwin(item.district, {
        scenarioPreset: 'baseline',
        industrialBoostPct: 0,
        agriProductivityBoostPct: 0,
        infraConnectivityBoost: 0,
        populationGrowthPct: 0.7,
      }),
    }));

    const years = runs[0]?.twin.map((p) => p.year) ?? [];
    const series = years.map((yr, idx) => {
      const point: Record<string, number> = { year: yr };
      for (const run of runs) {
        point[run.item.district.id] = Math.round(run.twin[idx]?.simulatedGddpCr ?? 0);
      }
      return point;
    });

    const milestones = new Map(
      runs.map((r) => {
        const pt2034 = r.twin.find((p) => p.year === 2034);
        const pt2047 = r.twin.find((p) => p.year === 2047) ?? r.twin[r.twin.length - 1];
        return [
          r.item.district.id,
          {
            gddp2034Cr: pt2034?.simulatedGddpCr ?? r.item.district.gddpCurrentCr,
            gddp2047Cr: pt2047?.simulatedGddpCr ?? r.item.district.gddpCurrentCr,
            pci2047Rs: pt2047?.simulatedPciRs ?? r.item.district.perCapitaIncomeRs,
          },
        ] as const;
      })
    );

    return { series, milestones };
  }, [comparedItems]);

  const nearestHubByDistrict = useMemo(() => {
    const bundle = defaultSpatialIntelligenceService.computeSpatialBundle(analytics);
    const map = new Map<string, { name: string; distanceKm: number } | null>();
    for (const item of comparedItems) {
      const ctx = defaultSpatialIntelligenceService.getDistrictSpatialContext(
        item.district.id,
        analytics,
        bundle
      );
      map.set(
        item.district.id,
        ctx.accessibility.nearestHubName && ctx.accessibility.nearestHubDistanceKm !== null
          ? {
              name: ctx.accessibility.nearestHubName,
              distanceKm: Math.round(ctx.accessibility.nearestHubDistanceKm),
            }
          : null
      );
    }
    return map;
  }, [analytics, comparedItems]);

  const availableToAdd = useMemo(
    () => analytics.filter((a) => !comparedIds.includes(a.district.id)),
    [analytics, comparedIds]
  );

  const handleAddDistrict = () => {
    if (comparedIds.length >= MAX_COMPARED_DISTRICTS) return;
    const candidate = comparedIds.includes(addDistrictId)
      ? availableToAdd[0]?.district.id
      : addDistrictId;
    if (!candidate) return;
    setComparedIds((prev) => [...prev, candidate]);
    const nextAvail = analytics.find(
      (a) => a.district.id !== candidate && !comparedIds.includes(a.district.id)
    );
    if (nextAvail) setAddDistrictId(nextAvail.district.id);
  };

  const handleRemoveDistrict = (id: string) => {
    if (comparedIds.length <= MIN_COMPARED_DISTRICTS) return;
    setComparedIds((prev) => prev.filter((x) => x !== id));
  };

  const handleExportComparisonCsv = () => {
    const safeCell = (v: string | number) => {
      const s = String(v);
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const headers = ['Indicator', ...comparedItems.map((i) => i.district.name)];
    const rows: Array<Array<string | number>> = [
      ['Macro-Region', ...comparedItems.map((i) => i.district.region)],
      ['State DEI Rank', ...comparedItems.map((i) => `#${i.rank}/26`)],
      ['Composite DEI Score', ...comparedItems.map((i) => i.deiScore)],
      ['Development Class', ...comparedItems.map((i) => i.devClass)],
      ['GDDP Current (INR Cr)', ...comparedItems.map((i) => i.district.gddpCurrentCr)],
      ['GDDP Constant (INR Cr)', ...comparedItems.map((i) => i.district.gddpConstantCr)],
      ['Per Capita Income (INR)', ...comparedItems.map((i) => i.district.perCapitaIncomeRs)],
      ['Real Annual Growth (%)', ...comparedItems.map((i) => i.district.realGrowthPct)],
      ['Agriculture GVA Share (%)', ...comparedItems.map((i) => i.district.agricultureSharePct)],
      ['Industry GVA Share (%)', ...comparedItems.map((i) => i.district.industrySharePct)],
      ['Services GVA Share (%)', ...comparedItems.map((i) => i.district.servicesSharePct)],
      ['Diversification Score', ...comparedItems.map((i) => i.diversificationScore)],
      ['Composite Risk Score', ...comparedItems.map((i) => i.compositeRiskScore)],
      [
        'Projected 2034 GDDP Baseline (Cr)',
        ...comparedItems.map((i) => twinComparisons.milestones.get(i.district.id)?.gddp2034Cr ?? 0),
      ],
      [
        'Projected 2047 GDDP Baseline (Cr)',
        ...comparedItems.map((i) => twinComparisons.milestones.get(i.district.id)?.gddp2047Cr ?? 0),
      ],
    ];

    const csv = [headers, ...rows].map((r) => r.map(safeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-district-comparison-${comparedIds.join('-vs-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const { context: spatialContext } = useDistrictSpatialContext(selectedDistrictId, analytics);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setViewMode('compare')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              viewMode === 'compare'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            District Benchmarking
          </button>
          <button
            type="button"
            onClick={() => setViewMode('water')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              viewMode === 'water'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Water &amp; Irrigation Basin
          </button>
        </div>
        {basinHandoffNote && viewMode === 'compare' && (
          <span className="text-xs text-blue-700 dark:text-blue-400">
            Loaded top districts from {basinHandoffNote}
          </span>
        )}
      </div>

      {viewMode === 'water' ? (
        <WaterIrrigationPanel
          analytics={analytics}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={onSelectDistrict}
          onCompareTopBasinDistricts={handleCompareTopBasinDistricts}
        />
      ) : (
        <>
          <SpatialContextStrip context={spatialContext} workspaceFocus="compare" />
          <DistrictComparatorWorkbench
            analytics={analytics}
            comparedIds={comparedIds}
            onChangeComparedIds={setComparedIds}
            selectedDistrictId={selectedDistrictId}
            onSelectDistrict={onSelectDistrict}
            onNavigate={onNavigate}
          />
          {/* Header & Presets */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Multi-District Benchmarking · DEI Radar, GIS Hub Proximity, SHAP Drivers &amp; 2047 Trajectories
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Head-to-Head District Comparison Studio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {COMPARISON_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setComparedIds(preset.ids)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleExportComparisonCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Selected District Bar (2 to 4 slots) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {comparedItems.map((item, idx) => (
            <div
              key={item.district.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: COMPARE_COLORS[idx % COMPARE_COLORS.length] }}
              />
              <button
                type="button"
                onClick={() => onSelectDistrict(item.district.id)}
                className="font-semibold text-slate-900 dark:text-slate-100 hover:underline"
              >
                {item.district.name}
              </button>
              <span className="font-mono text-[11px] text-slate-500">#{item.rank}</span>
              {comparedItems.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleRemoveDistrict(item.district.id)}
                  aria-label={`Remove ${item.district.name}`}
                  className="text-slate-400 hover:text-red-600 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {comparedItems.length < 4 && availableToAdd.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Add district to comparison"
              value={availableToAdd.some((a) => a.district.id === addDistrictId) ? addDistrictId : availableToAdd[0].district.id}
              onChange={(e) => setAddDistrictId(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
            >
              {availableToAdd.map((a) => (
                <option key={a.district.id} value={a.district.id}>
                  #{a.rank} · {a.district.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddDistrict}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Add ({comparedItems.length}/4)
            </button>
          </div>
        )}
      </div>

      {/* Dual Visual Comparison Grid: 6-Dimension DEI Radar + 2019-2047 Trajectory */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              6-Dimension DEI Profile Overlay
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Min-max normalised structural strengths across all 6 Chapter 14 dimensions (0–100)
            </p>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="74%">
                <PolarGrid stroke="#cbd5e1" className="dark:opacity-25" />
                <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11, fill: '#64748b' }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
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
                {comparedItems.map((item, idx) => (
                  <Radar
                    key={item.district.id}
                    name={item.district.name}
                    dataKey={item.district.id}
                    stroke={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                    fill={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                ))}
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              2019–2047 Baseline GDDP Trajectory Comparison (₹ Crore)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Calibrated 2019–2025 baseline joined to conditional baseline Digital Twin projections through 2047
            </p>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={twinComparisons.series} margin={{ top: 8, right: 16, left: 6, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(val: number) => `${Math.round(val / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [formatInrCrore(Number(value ?? 0)), '']}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                {comparedItems.map((item, idx) => (
                  <Line
                    key={item.district.id}
                    type="monotone"
                    dataKey={item.district.id}
                    name={item.district.name}
                    stroke={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                    strokeWidth={2.2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Structured Side-by-Side Comparison Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Side-by-Side Economic, Spatial, ML SHAP &amp; 2047 Benchmark Matrix
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Highest-performing economic figures per row are bolded for rapid comparative evaluation
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <th className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-400 w-56">
                  Analytical Indicator
                </th>
                {comparedItems.map((item, idx) => (
                  <th key={item.district.id} className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: COMPARE_COLORS[idx % COMPARE_COLORS.length] }}
                        />
                        {item.district.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectDistrict(item.district.id);
                          onNavigate('bi-exports');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline"
                        title="Generate PDF brief for this district"
                      >
                        <FileText className="w-3 h-3" />
                        PDF
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium">Region &amp; Corridor</td>
                {comparedItems.map((i) => (
                  <td key={i.district.id} className="py-2.5 px-4 text-slate-800 dark:text-slate-200">
                    {i.district.region} · <span className="text-slate-500">{i.district.corridorTag}</span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium">DEI Score &amp; Rank</td>
                {comparedItems.map((i) => (
                  <td key={i.district.id} className="py-2.5 px-4 font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                    {i.deiScore} / 100 (#{i.rank} · {i.devClass})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium">GDDP (Current Prices)</td>
                {comparedItems.map((i) => (
                  <td key={i.district.id} className="py-2.5 px-4 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {formatInrCrore(i.district.gddpCurrentCr)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium">Per Capita Income</td>
                {comparedItems.map((i) => (
                  <td key={i.district.id} className="py-2.5 px-4 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatInr(i.district.perCapitaIncomeRs)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium">Real Growth / 5-Yr CAGR</td>
                {comparedItems.map((i) => (
                  <td key={i.district.id} className="py-2.5 px-4 font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                    +{i.district.realGrowthPct}% / +{i.district.cagr5YrPct}%
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium">Sectoral GVA (Agri / Ind / Serv)</td>
                {comparedItems.map((i) => (
                  <td key={i.district.id} className="py-2.5 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {i.district.agricultureSharePct}% / {i.district.industrySharePct}% / {i.district.servicesSharePct}%
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium">Diversification &amp; Risk</td>
                {comparedItems.map((i) => (
                  <td key={i.district.id} className="py-2.5 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    Div {i.diversificationScore} (HHI {i.hhi}) · Risk {i.riskLevel} ({i.compositeRiskScore})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium">Nearest Port / SEZ / Airport (WGS84)</td>
                {comparedItems.map((i) => {
                  const hub = nearestHubByDistrict.get(i.district.id);
                  return (
                    <td key={i.district.id} className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      {hub ? (
                        <>
                          {hub.name} <span className="font-mono text-slate-500">({hub.distanceKm} km)</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium">2034 / 2047 Baseline GDDP</td>
                {comparedItems.map((i) => {
                  const ms = twinComparisons.milestones.get(i.district.id);
                  return (
                    <td key={i.district.id} className="py-2.5 px-4 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {ms ? `${formatInrCrore(ms.gddp2034Cr)} → ${formatInrCrore(ms.gddp2047Cr)}` : '—'}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400 font-medium align-top">
                  Top Phase 4 Permutation SHAP Drivers
                </td>
                {comparedItems.map((i) => {
                  const shap = shapByDistrict[i.district.id];
                  const top3 = shap?.contributions.slice(0, 3) ?? [];
                  return (
                    <td key={i.district.id} className="py-2.5 px-4 align-top">
                      <div className="space-y-1">
                        {top3.map((c) => (
                          <div key={c.featureKey} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-600 dark:text-slate-400 truncate">{c.feature}</span>
                            <span
                              className={`font-mono font-semibold shrink-0 ${
                                c.shapValue >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                              }`}
                            >
                              {c.shapValue >= 0 ? '+' : ''}
                              {c.shapValue.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <Phase6DomainExplorerPanel />
        </>
      )}
    </div>
  );
};
