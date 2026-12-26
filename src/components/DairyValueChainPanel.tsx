import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Droplets,
  Factory,
  Leaf,
  Search,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ComputedDistrictAnalytics } from '../types/economic';
import {
  DAIRY_STRATEGY_PRESETS,
  dairyValueChainToCsv,
  simulateDairyValueChain,
  type CrosswalkAllocationMethod,
  type DairyStrategyPreset,
} from '../utils/dairyValueChainEngine';
import { formatInr, formatInrCrore } from '../utils/analytics';

interface DairyValueChainPanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}

const PRESET_ORDER: DairyStrategyPreset[] = [
  'baseline',
  'white_revolution_2',
  'cold_chain_value_add',
  'climate_smart_biogas',
];

export const DairyValueChainPanel: React.FC<DairyValueChainPanelProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
}) => {
  const [preset, setPreset] = useState<DairyStrategyPreset>('white_revolution_2');
  const [allocationMethod, setAllocationMethod] =
    useState<CrosswalkAllocationMethod>('mandal_weighted');
  const [geneticYieldBoostPct, setGeneticYieldBoostPct] = useState<number>(
    DAIRY_STRATEGY_PRESETS.white_revolution_2.geneticYieldBoostPct
  );
  const [fodderSecurityBoostPct, setFodderSecurityBoostPct] = useState<number>(
    DAIRY_STRATEGY_PRESETS.white_revolution_2.fodderSecurityBoostPct
  );
  const [coldChainTargetPct, setColdChainTargetPct] = useState<number>(
    DAIRY_STRATEGY_PRESETS.white_revolution_2.coldChainTargetPct
  );
  const [valueAddSharePct, setValueAddSharePct] = useState<number>(
    DAIRY_STRATEGY_PRESETS.white_revolution_2.valueAddSharePct
  );
  const [biogasAdoptionPct, setBiogasAdoptionPct] = useState<number>(
    DAIRY_STRATEGY_PRESETS.white_revolution_2.biogasAdoptionPct
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [regionFilter, setRegionFilter] = useState<string>('All');

  const applyPreset = (nextPreset: DairyStrategyPreset) => {
    const spec = DAIRY_STRATEGY_PRESETS[nextPreset];
    setPreset(nextPreset);
    setGeneticYieldBoostPct(spec.geneticYieldBoostPct);
    setFodderSecurityBoostPct(spec.fodderSecurityBoostPct);
    setColdChainTargetPct(spec.coldChainTargetPct);
    setValueAddSharePct(spec.valueAddSharePct);
    setBiogasAdoptionPct(spec.biogasAdoptionPct);
  };

  const result = useMemo(
    () =>
      simulateDairyValueChain(analytics, {
        preset,
        allocationMethod,
        geneticYieldBoostPct,
        fodderSecurityBoostPct,
        coldChainTargetPct,
        valueAddSharePct,
        biogasAdoptionPct,
        focusDistrictId: selectedDistrictId,
      }),
    [
      analytics,
      preset,
      allocationMethod,
      geneticYieldBoostPct,
      fodderSecurityBoostPct,
      coldChainTargetPct,
      valueAddSharePct,
      biogasAdoptionPct,
      selectedDistrictId,
    ]
  );

  const top10SitingData = useMemo(
    () =>
      [...result.districts]
        .sort((a, b) => b.unorganizedSurplusLlpd - a.unorganizedSurplusLlpd)
        .slice(0, 10)
        .map((d) => ({
          name: d.districtName.replace('Dr. B.R. Ambedkar ', '').replace('Sri Potti Sriramulu ', ''),
          organizedLlpd: d.baselineColdChainLlpd,
          surplusGapLlpd: d.unorganizedSurplusLlpd,
        })),
    [result.districts]
  );

  const filteredDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.districts.filter((d) => {
      const regionOk = regionFilter === 'All' || d.region === regionFilter;
      const queryOk =
        !q ||
        d.districtName.toLowerCase().includes(q) ||
        d.parentOldDistricts.some((p) => p.toLowerCase().includes(q)) ||
        d.region.toLowerCase().includes(q);
      return regionOk && queryOk;
    });
  }, [result.districts, searchQuery, regionFilter]);

  const handleDownloadCsv = () => {
    const csv = dairyValueChainToCsv(result);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-dairy-value-chain-${preset}-${allocationMethod}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Control Studio */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              13-to-26 Mandal-Weighted Dairy Value-Chain &amp; Cold-Chain Simulator (2025–2035)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Mass-conserving analytical disaggregation of the 13-district livestock baseline to 26 districts for Bulk Milk Cooler siting, POL-FP-2024 subsidy sizing, and methane-to-biogas modeling.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setAllocationMethod('mandal_weighted')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  allocationMethod === 'mandal_weighted'
                    ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Mandal-Weighted
              </button>
              <button
                type="button"
                onClick={() => setAllocationMethod('agri_area_weighted')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  allocationMethod === 'agri_area_weighted'
                    ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Agri-Area Weighted
              </button>
            </div>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export 26-District CSV
            </button>
          </div>
        </div>

        {/* Strategy Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {PRESET_ORDER.map((pid) => {
            const spec = DAIRY_STRATEGY_PRESETS[pid];
            const active = preset === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => applyPreset(pid)}
                className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-colors ${
                  active
                    ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <p className="font-semibold">{spec.shortLabel}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  {spec.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* 5 Interactive Policy Levers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-1">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Genetics &amp; Yield</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                +{geneticYieldBoostPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={45}
              step={1}
              value={geneticYieldBoostPct}
              onChange={(e) => setGeneticYieldBoostPct(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Fodder &amp; Silage</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                +{fodderSecurityBoostPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={fodderSecurityBoostPct}
              onChange={(e) => setFodderSecurityBoostPct(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Cold-Chain Target</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {coldChainTargetPct}%
              </span>
            </div>
            <input
              type="range"
              min={25}
              max={85}
              step={1}
              value={coldChainTargetPct}
              onChange={(e) => setColdChainTargetPct(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Value-Add Mix</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {valueAddSharePct}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={60}
              step={1}
              value={valueAddSharePct}
              onChange={(e) => setValueAddSharePct(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Biogas Digesters</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {biogasAdoptionPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={biogasAdoptionPct}
              onChange={(e) => setBiogasAdoptionPct(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>

        {/* Mass Conservation Verification Strip */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            13 → 26 Mass-Conservation Verified: {result.allocated26TotalHead2019.toLocaleString('en-IN')} head (Δ {result.conservationDeltaHead} vs 13-district census)
          </span>
          <span className="font-mono tabular-nums">
            Spotlight: {result.focusDistrict.districtName} · {result.focusDistrict.projected2035MilkLlpd} LLPD · {result.focusDistrict.recommendedBmcUnits} BMCs needed
          </span>
        </div>
      </div>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>2035 Projected Milk Output</span>
            <Droplets className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {result.projected2035MilkMmt} MMT/yr
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            +{result.milkOutputGainPct}% vs 2025 · {result.projected2035MilkLlpd} LLPD
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>2035 Statewide Dairy GVA</span>
            <TrendingUp className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {formatInrCrore(result.projected2035DairyGvaCr)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            +{formatInr(result.estimatedFarmerIncomeUpliftRsPerYr)} / household / yr
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Cold-Chain CAPEX &amp; POL-FP Subsidy</span>
            <Factory className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(result.totalColdChainCapexCr)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            30% POL-FP-2024 Grant: {formatInrCrore(result.totalPolicyFpSubsidyCr)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Spoilage Saved &amp; Biogas CO2e</span>
            <Leaf className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            -{result.annualCo2eAbatedKt.toLocaleString('en-IN')} kt CO2e
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            {result.annualSpoilageAvoidedMillionLitres}M L saved · CBG ₹{result.annualBiogasRevenueCr} Cr
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: 2025-2035 Dairy GVA & Milk Trajectory */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2025–2035 Dairy GVA Transformation &amp; Milk Volume Trajectory
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Stacked Raw vs. Value-Added Dairy GVA (₹ Cr) against total statewide milk output (MMT/yr).
            </p>
          </div>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={result.yearlyTrajectory}
                margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#059669' }}
                  unit="M"
                />
                <Tooltip
                  formatter={(val: unknown, name: unknown) => {
                    const n = Number(val ?? 0);
                    if (name === 'milkOutputMmt') return [`${n.toFixed(2)} MMT`, 'Milk Output'];
                    return [`₹${n.toLocaleString('en-IN')} Cr`, String(name ?? '')];
                  }}
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    borderColor: '#cbd5e1',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  yAxisId="left"
                  dataKey="rawMilkGvaCr"
                  stackId="gva"
                  name="Raw Milk GVA (₹ Cr)"
                  fill="#94a3b8"
                />
                <Bar
                  yAxisId="left"
                  dataKey="valueAddGvaCr"
                  stackId="gva"
                  name="Value-Add GVA (₹ Cr)"
                  fill="#1d4ed8"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="milkOutputMmt"
                  name="Milk Output (MMT)"
                  stroke="#059669"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Top 10 Cold-Chain Surplus Gap & BMC Siting Priority */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Top 10 Dairy Plant &amp; Cold-Chain Siting Priorities (LLPD)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Existing organized chilling capacity vs. projected unorganized milk surplus requiring new BMCs &amp; dairy parks.
            </p>
          </div>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={top10SitingData}
                margin={{ top: 8, right: 12, left: 0, bottom: 28 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10.5, fill: '#64748b' }}
                  angle={-22}
                  textAnchor="end"
                  interval={0}
                  height={48}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit=" L" />
                <Tooltip
                  formatter={(val: unknown, name: unknown) => [
                    `${Number(val ?? 0).toFixed(2)} LLPD`,
                    name === 'organizedLlpd' ? 'Existing Organized Cold-Chain' : 'Unorganized Surplus Gap',
                  ]}
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    borderColor: '#cbd5e1',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="organizedLlpd"
                  stackId="milk"
                  name="Existing Chilling (LLPD)"
                  fill="#0f172a"
                />
                <Bar
                  dataKey="surplusGapLlpd"
                  stackId="milk"
                  name="Unorganized Surplus Gap (LLPD)"
                  fill="#d97706"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 26-District Mandal-Crosswalk Livestock & Dairy Plant Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              26-District Proportional Livestock Crosswalk &amp; Cold-Chain Investment Matrix
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Analytical 13→26 crosswalk estimates preserving exact 2019 totals. Click any row to spotlight that district.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter district or parent..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-44"
              />
            </div>
            <select
              aria-label="Filter dairy region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Regions</option>
              <option value="North Andhra">North Andhra</option>
              <option value="Coastal Andhra">Coastal Andhra</option>
              <option value="Rayalaseema">Rayalaseema</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-4">Successor District (26)</th>
                <th className="py-2.5 px-3 text-right">Est. Herd (2019)</th>
                <th className="py-2.5 px-3 text-right">Buffalo %</th>
                <th className="py-2.5 px-3 text-right">2035 Milk</th>
                <th className="py-2.5 px-3 text-right">Surplus Gap</th>
                <th className="py-2.5 px-3 text-right">BMCs Needed</th>
                <th className="py-2.5 px-3 text-right">POL-FP Grant</th>
                <th className="py-2.5 px-3 text-right">2035 Dairy GVA</th>
                <th className="py-2.5 px-4 text-right">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDistricts.map((row) => {
                const isSel = row.districtId === selectedDistrictId;
                return (
                  <tr
                    key={row.districtId}
                    onClick={() => onSelectDistrict(row.districtId)}
                    className={`cursor-pointer transition-colors ${
                      isSel
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {row.districtName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        From: {row.parentOldDistricts.join(', ')}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {(row.allocatedTotalHead2019 / 1000).toFixed(0)}k
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {row.buffaloSharePct}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {row.projected2035MilkLlpd} LLPD
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                      {row.unorganizedSurplusLlpd} LLPD
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {row.recommendedBmcUnits}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      ₹{row.policyFpSubsidyCr} Cr
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      ₹{row.projected2035DairyGvaCr.toLocaleString('en-IN')} Cr
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      {row.plantSitingPriorityScore}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
