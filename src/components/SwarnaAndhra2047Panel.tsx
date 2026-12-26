import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, RotateCcw, Search } from 'lucide-react';
import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';
import { formatInr, formatInrCrore } from '../utils/analytics';
import {
  simulateSwarnaAndhra2047,
  VISION_2047_PATHWAYS,
  vision2047ToCsv,
  type Vision2047Pathway,
} from '../utils/vision2047Engine';

interface SwarnaAndhra2047PanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onInspectDistrict: (districtId: string) => void;
}

export const SwarnaAndhra2047Panel: React.FC<SwarnaAndhra2047PanelProps> = ({
  analytics,
  selectedDistrictId,
  onInspectDistrict,
}) => {
  const [pathway, setPathway] = useState<Vision2047Pathway>('swarna_andhra_2047');
  const [targetGsdpLakhCr, setTargetGsdpLakhCr] = useState<number>(195);
  const [indBoost, setIndBoost] = useState<number>(
    VISION_2047_PATHWAYS.swarna_andhra_2047.industrialCagrBoostPct
  );
  const [servBoost, setServBoost] = useState<number>(
    VISION_2047_PATHWAYS.swarna_andhra_2047.servicesCagrBoostPct
  );
  const [agriBoost, setAgriBoost] = useState<number>(
    VISION_2047_PATHWAYS.swarna_andhra_2047.agriProductivityBoostPct
  );
  const [convergenceIntensity, setConvergenceIntensity] = useState<number>(
    VISION_2047_PATHWAYS.swarna_andhra_2047.convergenceTransferIntensity
  );
  const [regionFilter, setRegionFilter] = useState<'All' | RegionName>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const applyPathway = (next: Vision2047Pathway) => {
    const p = VISION_2047_PATHWAYS[next];
    setPathway(next);
    setIndBoost(p.industrialCagrBoostPct);
    setServBoost(p.servicesCagrBoostPct);
    setAgriBoost(p.agriProductivityBoostPct);
    setConvergenceIntensity(p.convergenceTransferIntensity);
  };

  const resetDefaults = () => {
    setTargetGsdpLakhCr(195);
    applyPathway('swarna_andhra_2047');
  };

  const sim = useMemo(
    () =>
      simulateSwarnaAndhra2047(analytics, {
        pathway,
        targetGsdp2047LakhCr: targetGsdpLakhCr,
        industrialCagrBoostPct: indBoost,
        servicesCagrBoostPct: servBoost,
        agriProductivityBoostPct: agriBoost,
        convergenceTransferIntensity: convergenceIntensity,
        usdInrRate: 84,
      }),
    [analytics, pathway, targetGsdpLakhCr, indBoost, servBoost, agriBoost, convergenceIntensity]
  );

  const regionalChartData = useMemo(
    () =>
      sim.annualTrajectory.map((pt) => ({
        year: pt.year,
        coastalLakhs: Number((pt.coastalPciRs / 100_000).toFixed(2)),
        northLakhs: Number((pt.northAndhraPciRs / 100_000).toFixed(2)),
        rayalaseemaLakhs: Number((pt.rayalaseemaPciRs / 100_000).toFixed(2)),
        gini: pt.pciGini,
      })),
    [sim.annualTrajectory]
  );

  const filteredDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sim.districts.filter((d) => {
      if (regionFilter !== 'All' && d.region !== regionFilter) return false;
      if (q && !d.districtName.toLowerCase().includes(q) && !d.region.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [sim.districts, regionFilter, searchQuery]);

  const handleExportCsv = () => {
    const csv = vision2047ToCsv(sim);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swarna-andhra-2047-${sim.pathway}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onTrack = sim.targetGapLakhCr >= 0;

  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              All 26 Districts · Bottom-Up Sectoral Compounding &amp; Solow β-Convergence (2025–2047)
            </p>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Swarna Andhra @ 2047 Statewide Macroeconomic Convergence Simulator
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {VISION_2047_PATHWAYS[pathway].summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export 2047 Trajectory (.csv)
            </button>
          </div>
        </div>

        {/* Pathway Preset Segmented Selector */}
        <div className="mt-4 flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 w-fit">
          {(
            [
              'baseline_trend',
              'swarna_andhra_2047',
              'convergence_first',
              'climate_constrained',
            ] as Vision2047Pathway[]
          ).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPathway(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                pathway === key
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {VISION_2047_PATHWAYS[key].label}
            </button>
          ))}
        </div>

        {/* Interactive Policy Levers */}
        <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="v2047-target" className="font-medium text-slate-700 dark:text-slate-300">
                2047 GSDP Goal
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                ₹{targetGsdpLakhCr} L Cr
              </span>
            </div>
            <input
              id="v2047-target"
              type="range"
              min={80}
              max={280}
              step={5}
              value={targetGsdpLakhCr}
              onChange={(e) => setTargetGsdpLakhCr(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              ${sim.targetGsdp2047UsdTrillion}T USD (@ ₹84/$)
            </p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="v2047-ind" className="font-medium text-slate-700 dark:text-slate-300">
                Industry Boost
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {indBoost >= 0 ? `+${indBoost}` : indBoost} pp
              </span>
            </div>
            <input
              id="v2047-ind"
              type="range"
              min={-2}
              max={5.5}
              step={0.1}
              value={indBoost}
              onChange={(e) => setIndBoost(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">VCIC / CBIC / HBIC corridors</p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="v2047-serv" className="font-medium text-slate-700 dark:text-slate-300">
                Services &amp; GCC Boost
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {servBoost >= 0 ? `+${servBoost}` : servBoost} pp
              </span>
            </div>
            <input
              id="v2047-serv"
              type="range"
              min={-2}
              max={5.5}
              step={0.1}
              value={servBoost}
              onChange={(e) => setServBoost(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">IT, Ports, Logistics &amp; Tourism</p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="v2047-agri" className="font-medium text-slate-700 dark:text-slate-300">
                Agri &amp; Aqua Boost
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {agriBoost >= 0 ? `+${agriBoost}` : agriBoost} pp
              </span>
            </div>
            <input
              id="v2047-agri"
              type="range"
              min={-2}
              max={4}
              step={0.1}
              value={agriBoost}
              onChange={(e) => setAgriBoost(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Food processing, aqua &amp; dairy</p>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="v2047-conv" className="font-medium text-slate-700 dark:text-slate-300">
                β-Convergence Intensity
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {Math.round(convergenceIntensity * 100)}%
              </span>
            </div>
            <input
              id="v2047-conv"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={convergenceIntensity}
              onChange={(e) => setConvergenceIntensity(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Catch-up speed for lower-PCI districts</p>
          </div>
        </div>
      </section>

      {/* 4-Column Executive Milestone KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Projected 2047 State GSDP</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            ₹{sim.gsdp2047LakhCr} L Cr
          </p>
          <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            ${sim.gsdp2047UsdTrillion} Trillion USD · 2034: ₹{sim.gsdp2034LakhCr} L Cr
          </p>
          <p
            className={`mt-1 text-[11px] font-medium ${
              onTrack
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {sim.targetAchievementPct}% of ₹{sim.targetGsdp2047LakhCr} L Cr target (
            {onTrack ? `+₹${sim.targetGapLakhCr} L Cr surplus` : `₹${Math.abs(sim.targetGapLakhCr)} L Cr gap`})
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">2047 Weighted Per Capita Income</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInr(sim.pci2047Rs)}
          </p>
          <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            ${sim.pci2047Usd.toLocaleString('en-US')} USD · {sim.pciMultiple2047}× vs 2025
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            2025 Baseline: {formatInr(sim.pci2025Rs)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Required vs. Implied CAGR (22-Yr)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {sim.impliedStateCagrPct}% / yr
          </p>
          <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            Required: {sim.requiredStateCagrPct}% · Gap:{' '}
            {sim.cagrShortfallPct > 0 ? `+${sim.cagrShortfallPct} pp needed` : `${Math.abs(sim.cagrShortfallPct)} pp ahead`}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            $1T Milestone: {sim.yearCrosses1TrillionUsd ?? 'Post-2047'} · $2T:{' '}
            {sim.yearCrosses2TrillionUsd ?? 'Post-2047'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Spatial Equity (Inter-District Gini)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {sim.gini2047.toFixed(4)}
          </p>
          <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            2025: {sim.gini2025.toFixed(4)} · Delta:{' '}
            {sim.giniChangeBps > 0 ? `+${sim.giniChangeBps}` : sim.giniChangeBps} bps
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            β-Convergence Slope: {sim.betaConvergenceSlope} (
            {sim.betaConvergenceSlope < 0 ? 'Converging' : 'Diverging'})
          </p>
        </div>
      </section>

      {/* 2-Column Analytical Visual Split */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: Sectoral GSDP Stacked Area */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                2025–2047 Statewide GSDP Structural Transformation (₹ Lakh Cr)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Agri {sim.structuralShift2025To2047.agriStartPct}%→{sim.structuralShift2025To2047.agriEndPct}% ·
                Ind {sim.structuralShift2025To2047.industryStartPct}%→{sim.structuralShift2025To2047.industryEndPct}% ·
                Serv {sim.structuralShift2025To2047.servicesStartPct}%→{sim.structuralShift2025To2047.servicesEndPct}%
              </p>
            </div>
          </div>

          <div className="flex-1 min-h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sim.annualTrajectory} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit=" L" />
                <Tooltip
                  formatter={(value, name) => [
                    `₹${Number(value ?? 0).toFixed(2)} Lakh Cr`,
                    name === 'agriGvaLakhCr'
                      ? 'Agriculture & Allied'
                      : name === 'industryGvaLakhCr'
                      ? 'Industry & Manufacturing'
                      : 'Services & Digital',
                  ]}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <ReferenceLine
                  y={sim.targetGsdp2047LakhCr}
                  stroke="#d97706"
                  strokeDasharray="5 4"
                  label={{
                    value: `2047 Goal ₹${sim.targetGsdp2047LakhCr} L Cr`,
                    position: 'insideTopLeft',
                    fill: '#d97706',
                    fontSize: 11,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="agriGvaLakhCr"
                  stackId="1"
                  stroke="#16a34a"
                  fill="#16a34a"
                  fillOpacity={0.28}
                />
                <Area
                  type="monotone"
                  dataKey="industryGvaLakhCr"
                  stackId="1"
                  stroke="#1d4ed8"
                  fill="#1d4ed8"
                  fillOpacity={0.35}
                />
                <Area
                  type="monotone"
                  dataKey="servicesGvaLakhCr"
                  stackId="1"
                  stroke="#0284c7"
                  fill="#0284c7"
                  fillOpacity={0.3}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Regional PCI Convergence Trajectories */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Regional Per Capita Income Convergence (₹ Lakhs / Yr)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Coastal Andhra vs. Rayalaseema vs. North Andhra trajectory (2025–2047)
            </p>
          </div>

          <div className="flex-1 min-h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={regionalChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="L" />
                <Tooltip
                  formatter={(value, name) => [
                    `₹${Number(value ?? 0).toFixed(2)} Lakh`,
                    name === 'coastalLakhs'
                      ? 'Coastal Andhra'
                      : name === 'rayalaseemaLakhs'
                      ? 'Rayalaseema'
                      : 'North Andhra',
                  ]}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <Line
                  type="monotone"
                  dataKey="coastalLakhs"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="rayalaseemaLakhs"
                  stroke="#d97706"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="northLakhs"
                  stroke="#16a34a"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-2 text-xs">
            {sim.regionalSummary.map((r) => (
              <div key={r.region}>
                <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{r.region}</p>
                <p className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
                  ₹{r.gsdp2047LakhCr} L Cr ({r.share2047Pct}%)
                </p>
                <p className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                  CAGR {r.impliedCagrPct}%
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* All-26-District 2047 Convergence Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              All-26-District Swarna Andhra @ 2047 League &amp; Convergence Gap Table
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any district row to open its individual 2047 Digital Twin &amp; Phase 4 ETS forecast.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search district..."
                aria-label="Filter 2047 districts"
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-44"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {(['All', 'Coastal Andhra', 'Rayalaseema', 'North Andhra'] as const).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    regionFilter === reg
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {reg === 'Coastal Andhra' ? 'Coastal' : reg}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3">2047 Rank</th>
                <th className="py-2.5 px-3">District</th>
                <th className="py-2.5 px-3 text-right">2025 GDDP</th>
                <th className="py-2.5 px-3 text-right">2034 GDDP</th>
                <th className="py-2.5 px-3 text-right">2047 GDDP (INR / USD)</th>
                <th className="py-2.5 px-3 text-right">2047 PCI</th>
                <th className="py-2.5 px-3 text-right">22-Yr CAGR</th>
                <th className="py-2.5 px-3 text-right">Non-Agri Shift</th>
                <th className="py-2.5 pl-3 text-right">State Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredDistricts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No districts match your filter.
                  </td>
                </tr>
              ) : (
                filteredDistricts.map((row) => {
                  const isActive = row.districtId === selectedDistrictId;
                  return (
                    <tr
                      key={row.districtId}
                      onClick={() => onInspectDistrict(row.districtId)}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        #{row.rank2047}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {row.districtName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.region}</p>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {formatInrCrore(row.gddp2025Cr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatInrCrore(row.gddp2034Cr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 font-semibold">
                        {formatInrCrore(row.gddp2047Cr)}
                        <span className="block text-[10px] font-normal text-slate-500 dark:text-slate-400">
                          ${row.gddp2047UsdBillion}B USD
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatInr(row.pci2047Rs)}
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          ${row.pci2047Usd.toLocaleString('en-US')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {row.impliedCagrPct}%
                        </span>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          {row.cagrGapToTargetPct > 0
                            ? `${row.cagrGapToTargetPct} pp below goal`
                            : 'Above state goal'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.nonAgriShare2025Pct}% → {row.nonAgriShare2047Pct}%
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium text-blue-700 dark:text-blue-400">
                        {row.shareOfState2047Pct}%
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          {sim.methodologyNote}
        </p>
      </section>
    </div>
  );
};
