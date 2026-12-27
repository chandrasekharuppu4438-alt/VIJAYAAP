import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Download,
  Landmark,
  Lock,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Target,
  Unlock,
} from 'lucide-react';
import { useDistrictSpatialContext } from '../hooks/useSpatialContext';
import { SpatialContextStrip } from './gis/SpatialContextStrip';
import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';
import { formatInr, formatInrCrore } from '../utils/analytics';
import {
  buildAllocationPlanCsv,
  optimizeStateCapitalAllocation,
  type AllocationStrategy,
} from '../utils/budgetOptimizer';
import { FiscalSustainabilityPanel } from './FiscalSustainabilityPanel';

interface CapitalOptimizerModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onOpenDigitalTwin: (districtId: string) => void;
}

const STRATEGIES: Array<{
  id: AllocationStrategy;
  label: string;
  summary: string;
}> = [
  {
    id: 'balanced_pareto',
    label: 'Balanced Pareto',
    summary: 'Custom equity–efficiency trade-off via KKT marginal return equalization',
  },
  {
    id: 'growth_frontier',
    label: 'Growth Frontier',
    summary: 'Maximizes 5-year state GDDP expansion across highest-BCR growth poles',
  },
  {
    id: 'regional_convergence',
    label: 'Regional Convergence',
    summary: 'Compresses inter-district PCI Gini by prioritizing Rayalaseema & North Andhra',
  },
  {
    id: 'corridor_catalyst',
    label: 'Corridor Catalyst',
    summary: 'Concentrates catalytic CAPEX along VCIC, CBIC, HBIC & maritime nodes',
  },
];

export const CapitalOptimizerModule: React.FC<CapitalOptimizerModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  onOpenDigitalTwin,
}) => {
  const [workspaceView, setWorkspaceView] = useState<'allocator' | 'fiscal'>('allocator');
  const [totalBudgetCr, setTotalBudgetCr] = useState<number>(25_000);
  const [strategy, setStrategy] = useState<AllocationStrategy>('balanced_pareto');
  const [equityWeightPct, setEquityWeightPct] = useState<number>(45);
  const [maxDistrictSharePct, setMaxDistrictSharePct] = useState<number>(12);
  const [minDistrictSharePct, setMinDistrictSharePct] = useState<number>(1.5);
  const [lockedAllocations, setLockedAllocations] = useState<Record<string, number>>({});
  const [regionFilter, setRegionFilter] = useState<'All' | RegionName>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const optimization = useMemo(
    () =>
      optimizeStateCapitalAllocation(analytics, {
        totalBudgetCr,
        strategy,
        equityWeight: equityWeightPct / 100,
        minDistrictSharePct,
        maxDistrictSharePct,
        lockedAllocations,
      }),
    [
      analytics,
      totalBudgetCr,
      strategy,
      equityWeightPct,
      minDistrictSharePct,
      maxDistrictSharePct,
      lockedAllocations,
    ]
  );

  const lockedCount = Object.keys(lockedAllocations).length;
  const lockedSumCr = useMemo(
    () => Object.values(lockedAllocations).reduce((s, v) => s + v, 0),
    [lockedAllocations]
  );

  const filteredAllocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return optimization.allocations.filter((row) => {
      if (regionFilter !== 'All' && row.region !== regionFilter) return false;
      if (!q) return true;
      return (
        row.districtName.toLowerCase().includes(q) ||
        row.region.toLowerCase().includes(q) ||
        row.corridorTag.toLowerCase().includes(q) ||
        row.devClass.toLowerCase().includes(q)
      );
    });
  }, [optimization.allocations, regionFilter, searchQuery]);

  const activeFrontierPin = useMemo(() => {
    const target = optimization.effectiveEquityWeight;
    return optimization.paretoFrontier.reduce((best, pt) =>
      Math.abs(pt.equityWeight - target) < Math.abs(best.equityWeight - target) ? pt : best
    );
  }, [optimization.paretoFrontier, optimization.effectiveEquityWeight]);

  const regionalChartData = useMemo(
    () =>
      optimization.regionalSummary.map((r) => ({
        region: r.region,
        baselineGddpSharePct: r.baselineGddpSharePct,
        budgetSharePct: r.budgetSharePct,
        allocatedCr: r.allocatedCr,
        deltaGddpCr: r.projected5YrDeltaGddpCr,
      })),
    [optimization.regionalSummary]
  );

  const handleToggleLock = (districtId: string, currentAllocatedCr: number) => {
    setLockedAllocations((prev) => {
      const next = { ...prev };
      if (districtId in next) {
        delete next[districtId];
      } else {
        next[districtId] = Math.round(currentAllocatedCr);
      }
      return next;
    });
  };

  const handleLockedAmountChange = (districtId: string, raw: string) => {
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) return;
    const capped = Math.min(totalBudgetCr, Math.round(num));
    setLockedAllocations((prev) => ({ ...prev, [districtId]: capped }));
  };

  const handleReset = () => {
    setTotalBudgetCr(25_000);
    setStrategy('balanced_pareto');
    setEquityWeightPct(45);
    setMaxDistrictSharePct(12);
    setMinDistrictSharePct(1.5);
    setLockedAllocations({});
    setRegionFilter('All');
    setSearchQuery('');
  };

  const handleExportCsv = () => {
    const csv = buildAllocationPlanCsv(optimization);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-capital-allocation-${strategy}-${totalBudgetCr}cr.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeStrategyObj = STRATEGIES.find((s) => s.id === strategy) ?? STRATEGIES[0];

  const { context: spatialContext } = useDistrictSpatialContext(selectedDistrictId, analytics);

  return (
    <div className="space-y-6">
      <SpatialContextStrip context={spatialContext} workspaceFocus="investment" />
      {/* Workspace Header & Primary Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Public Finance &amp; Capital Solver · KKT Budget Allocator &amp; FRBM Debt-Sustainability Lab · 26 Districts
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Statewide Capital Allocation &amp; Fiscal FRBM Studio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setWorkspaceView('allocator')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'allocator'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              KKT Budget Allocator
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('fiscal')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'fiscal'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Landmark className="w-3.5 h-3.5" />
              Fiscal Buoyancy &amp; FRBM
            </button>
          </div>

          {workspaceView === 'allocator' && (
            <>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </>
          )}
        </div>
      </div>

      {workspaceView === 'fiscal' ? (
        <FiscalSustainabilityPanel
          analytics={analytics}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={onSelectDistrict}
          onApplyCapexHeadroom={(safeBudgetCr) => {
            const clamped = Math.max(5_000, Math.min(100_000, Math.round(safeBudgetCr / 500) * 500));
            setTotalBudgetCr(clamped);
            setWorkspaceView('allocator');
          }}
        />
      ) : (
        <>
      {/* Policy Objective Bar & Constraint Controls */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Allocation Policy Objective
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {activeStrategyObj.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg self-start xl:self-auto">
            {STRATEGIES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStrategy(s.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  strategy === s.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          {/* Total CAPEX Budget */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="budget-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Total State CAPEX Envelope
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatInrCrore(totalBudgetCr)}
              </span>
            </div>
            <input
              id="budget-slider"
              type="range"
              min={5000}
              max={100000}
              step={2500}
              value={totalBudgetCr}
              onChange={(e) => setTotalBudgetCr(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
              <span>₹5,000 Cr</span>
              <span>₹50,000 Cr</span>
              <span>₹1.0 L Cr</span>
            </div>
          </div>

          {/* Equity vs Efficiency Lambda */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="equity-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Equity Priority Weight (λ)
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {Math.round(optimization.effectiveEquityWeight * 100)}%
                {strategy !== 'balanced_pareto' ? ' · Preset' : ''}
              </span>
            </div>
            <input
              id="equity-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={strategy === 'balanced_pareto' ? equityWeightPct : Math.round(optimization.effectiveEquityWeight * 100)}
              onChange={(e) => {
                setStrategy('balanced_pareto');
                setEquityWeightPct(Number(e.target.value));
              }}
              className="w-full accent-emerald-600"
            />
            <div className="flex justify-between text-[11px] text-slate-400 mt-1">
              <span>Pure GDDP Growth</span>
              <span>Max Convergence</span>
            </div>
          </div>

          {/* Single-District Ceiling */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="cap-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Max Share per District
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {maxDistrictSharePct.toFixed(1)}%
              </span>
            </div>
            <input
              id="cap-slider"
              type="range"
              min={6}
              max={22}
              step={1}
              value={maxDistrictSharePct}
              onChange={(e) => setMaxDistrictSharePct(Number(e.target.value))}
              className="w-full accent-slate-700 dark:accent-slate-300"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
              <span>6% (Broad)</span>
              <span>22% (Concentrated)</span>
            </div>
          </div>

          {/* Floor + Locked Summary */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="floor-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Min District Floor
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {minDistrictSharePct.toFixed(1)}%
              </span>
            </div>
            <input
              id="floor-slider"
              type="range"
              min={0}
              max={3}
              step={0.5}
              value={minDistrictSharePct}
              onChange={(e) => setMinDistrictSharePct(Number(e.target.value))}
              className="w-full accent-slate-700 dark:accent-slate-300"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              <span>Locked districts: {lockedCount}</span>
              <span className="font-mono tabular-nums">
                {lockedCount > 0 ? formatInrCrore(lockedSumCr) : 'Auto-optimized'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Projected 5-Year Incremental GDDP
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(optimization.totalIncrementalGddpCr)}
          </div>
          <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            Portfolio BCR {optimization.portfolioBcr.toFixed(2)}x · Diminishing-returns α = 0.68
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Post-Allocation PCI Gini Index
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {optimization.postAllocationPciGini.toFixed(4)}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
            Baseline {optimization.baselinePciGini.toFixed(4)} ·{' '}
            <span
              className={
                optimization.giniReductionBps >= 0
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'text-amber-700 dark:text-amber-400 font-semibold'
              }
            >
              {optimization.giniReductionBps >= 0
                ? `-${optimization.giniReductionBps} bps gap`
                : `+${Math.abs(optimization.giniReductionBps)} bps gap`}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Top-to-Bottom District PCI Ratio
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {optimization.topToBottomPciRatioAfter.toFixed(2)}x
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
            From {optimization.topToBottomPciRatioBefore.toFixed(2)}x baseline spread
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Estimated 5-Year Direct &amp; Indirect Jobs
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {(optimization.totalEstimatedJobs / 100_000).toFixed(2)} L
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
            {optimization.totalEstimatedJobs.toLocaleString('en-IN')} jobs across 26 districts
          </div>
        </div>
      </div>

      {/* Pareto Frontier & Macro-Region Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: 21-Point Exact Pareto Frontier */}
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Equity–Efficiency Pareto Frontier (21 KKT Optimal Portfolios)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Trade-off between 5-year incremental state GDDP and inter-district PCI Gini compression across λ = 0%…100%
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
              Active λ = {Math.round(optimization.effectiveEquityWeight * 100)}%
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={optimization.paretoFrontier}
                margin={{ top: 10, right: 20, left: 10, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis
                  dataKey="equityWeightPct"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                  label={{
                    value: 'Equity Priority Weight (λ %)',
                    position: 'insideBottom',
                    offset: -6,
                    fontSize: 11,
                  }}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `₹${(Number(v) / 1000).toFixed(0)}k`}
                  width={58}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${v} bps`}
                  width={58}
                />
                <Tooltip
                  formatter={(value, name) => {
                    const num = Number(value ?? 0);
                    const label = String(name ?? '');
                    if (label === '5-Yr Incremental GDDP') return [formatInrCrore(num), label];
                    if (label === 'PCI Gini Reduction') return [`${num} bps`, label];
                    return [String(value ?? ''), label];
                  }}
                  labelFormatter={(label) => `Equity Weight λ = ${label}%`}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="incrementalGddpCr"
                  name="5-Yr Incremental GDDP"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="giniReductionBps"
                  name="PCI Gini Reduction"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={false}
                />
                <ReferenceDot
                  yAxisId="left"
                  x={activeFrontierPin.equityWeightPct}
                  y={activeFrontierPin.incrementalGddpCr}
                  r={5}
                  fill="#0284c7"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
                <ReferenceDot
                  yAxisId="right"
                  x={activeFrontierPin.equityWeightPct}
                  y={activeFrontierPin.giniReductionBps}
                  r={5}
                  fill="#059669"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Right: Macro-Region Capital Share vs Baseline GDDP Share */}
        <section className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Macro-Region Capital Share vs GDDP Share
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Compares each region&apos;s current output share against optimal CAPEX share
            </p>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionalChartData} margin={{ top: 6, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis dataKey="region" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} width={42} />
                <Tooltip formatter={(val) => [`${Number(val ?? 0).toFixed(1)}%`]} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="baselineGddpSharePct"
                  name="Baseline GDDP Share"
                  fill="#94a3b8"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="budgetSharePct"
                  name="Optimized CAPEX Share"
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {optimization.regionalSummary.map((r) => (
              <div key={r.region} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium text-slate-900 dark:text-slate-100">{r.region}</span>
                  <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                    · {r.districtCount} districts · BCR {r.avgBcr.toFixed(2)}x
                  </span>
                </div>
                <div className="font-mono tabular-nums text-right">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatInrCrore(r.allocatedCr)}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                    ({r.budgetSharePct.toFixed(1)}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 26-District Optimal Allocation Matrix with Lock/Override Controls */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-slate-500" />
              26-District Optimal Allocation Plan
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Lock any district&apos;s budget to fix cabinet earmarks; remaining districts re-solve to global KKT optimality instantly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter districts or corridors..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 w-52 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              {(['All', 'North Andhra', 'Coastal Andhra', 'Rayalaseema'] as const).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    regionFilter === reg
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {reg === 'All' ? 'All (26)' : reg}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredAllocations.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No districts match your current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setRegionFilter('All');
                setSearchQuery('');
              }}
              className="mt-3 px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/40"
            >
              Clear Search &amp; Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 text-left font-medium">District</th>
                  <th className="py-2.5 px-3 text-right font-medium">Allocated CAPEX</th>
                  <th className="py-2.5 px-3 text-right font-medium">Share</th>
                  <th className="py-2.5 px-3 text-right font-medium">5-Yr ΔGDDP</th>
                  <th className="py-2.5 px-3 text-right font-medium">BCR</th>
                  <th className="py-2.5 px-3 text-right font-medium">PCI Uplift</th>
                  <th className="py-2.5 px-3 text-right font-medium">Est. Jobs</th>
                  <th className="py-2.5 px-4 text-right font-medium">Earmark / Twin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredAllocations.map((row) => {
                  const isSelected = row.districtId === selectedDistrictId;
                  return (
                    <tr
                      key={row.districtId}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        isSelected ? 'bg-sky-50/50 dark:bg-sky-950/20' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectDistrict(row.districtId)}
                          className="text-left group"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400">
                            {row.districtName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {row.region} · DEI {row.deiScore.toFixed(1)} · {row.devClass}
                          </div>
                        </button>
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {row.locked ? (
                          <input
                            type="number"
                            min={0}
                            max={totalBudgetCr}
                            step={50}
                            value={lockedAllocations[row.districtId] ?? Math.round(row.allocatedCr)}
                            onChange={(e) => handleLockedAmountChange(row.districtId, e.target.value)}
                            aria-label={`Locked budget for ${row.districtName}`}
                            className="w-24 text-right px-2 py-1 text-xs font-mono tabular-nums bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded text-slate-900 dark:text-slate-100"
                          />
                        ) : (
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatInrCrore(row.allocatedCr)}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.budgetSharePct.toFixed(1)}%
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                        +{formatInrCrore(row.projected5YrDeltaGddpCr)}
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {row.benefitCostRatio.toFixed(2)}x
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        +{formatInr(row.projectedPciUpliftRs)}{' '}
                        <span className="text-slate-400">({row.projectedPciUpliftPct.toFixed(1)}%)</span>
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.estimatedJobs.toLocaleString('en-IN')}
                      </td>

                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleLock(row.districtId, row.allocatedCr)}
                            title={row.locked ? 'Unlock district budget' : 'Lock custom earmark'}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                              row.locked
                                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {row.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                            {row.locked ? 'Locked' : 'Lock'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDigitalTwin(row.districtId)}
                            title={`Open ${row.districtName} in 2047 Digital Twin`}
                            className="p-1 rounded text-slate-500 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
};
