import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Download,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';
import { useDistrictSpatialContext } from '../hooks/useSpatialContext';
import { SpatialContextStrip } from './gis/SpatialContextStrip';
import { formatInr, formatInrCrore } from '../utils/analytics';
import {
  buildStressTestCsv,
  runMacroShockStressTest,
  SHOCK_PRESETS,
  type ShockPresetId,
} from '../utils/stressTestEngine';
import { CleanEnergyGridPanel } from './CleanEnergyGridPanel';

interface ShockStressLabModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onOpenCapitalOptimizer: () => void;
}

export const ShockStressLabModule: React.FC<ShockStressLabModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  onOpenCapitalOptimizer,
}) => {
  const [viewMode, setViewMode] = useState<'stress' | 'energy'>('stress');
  const [preset, setPreset] = useState<ShockPresetId>('bay_cyclone');
  const [agriShockPct, setAgriShockPct] = useState<number>(16);
  const [industryShockPct, setIndustryShockPct] = useState<number>(9);
  const [servicesShockPct, setServicesShockPct] = useState<number>(7);
  const [targetRegion, setTargetRegion] = useState<'All' | RegionName>('Coastal Andhra');
  const [spatialContagionRho, setSpatialContagionRho] = useState<number>(0.28);
  const [regionFilter, setRegionFilter] = useState<'All' | RegionName>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [appliedEnergyShield, setAppliedEnergyShield] = useState<{
    shieldPct: number;
    presetLabel: string;
  } | null>(null);

  const applyPreset = (nextPreset: ShockPresetId) => {
    setPreset(nextPreset);
    setAppliedEnergyShield(null);
    const meta = SHOCK_PRESETS.find((p) => p.id === nextPreset);
    if (meta) {
      setAgriShockPct(meta.defaults.agriShockPct);
      setIndustryShockPct(meta.defaults.industryShockPct);
      setServicesShockPct(meta.defaults.servicesShockPct);
      setTargetRegion(meta.defaults.targetRegion);
      setSpatialContagionRho(meta.defaults.spatialContagionRho);
    }
  };

  const handleApplyEnergyShield = (shieldPct: number, presetLabel: string) => {
    const baseEnergy = SHOCK_PRESETS.find((p) => p.id === 'input_inflation_spike');
    const factor = Math.max(0.25, 1 - shieldPct / 100);
    setPreset('custom');
    setAgriShockPct(Math.max(1, Math.round((baseEnergy?.defaults.agriShockPct ?? 10) * factor)));
    setIndustryShockPct(Math.max(1, Math.round((baseEnergy?.defaults.industryShockPct ?? 14) * factor)));
    setServicesShockPct(Math.max(1, Math.round((baseEnergy?.defaults.servicesShockPct ?? 6) * factor)));
    setTargetRegion('All');
    setSpatialContagionRho(Number(((baseEnergy?.defaults.spatialContagionRho ?? 0.24) * Math.max(0.55, factor)).toFixed(2)));
    setAppliedEnergyShield({ shieldPct, presetLabel });
    setViewMode('stress');
  };

  const handleReset = () => {
    applyPreset('bay_cyclone');
    setRegionFilter('All');
    setSearchQuery('');
  };

  const stressResult = useMemo(
    () =>
      runMacroShockStressTest(analytics, {
        preset,
        agriShockPct,
        industryShockPct,
        servicesShockPct,
        targetRegion,
        spatialContagionRho,
      }),
    [analytics, preset, agriShockPct, industryShockPct, servicesShockPct, targetRegion, spatialContagionRho]
  );

  const top12ChartData = useMemo(
    () =>
      stressResult.districts.slice(0, 12).map((d) => ({
        name: d.districtName.length > 13 ? `${d.districtName.slice(0, 12)}…` : d.districtName,
        fullName: d.districtName,
        directLossCr: d.directLossCr,
        spilloverLossCr: d.spilloverLossCr,
      })),
    [stressResult.districts]
  );

  const filteredDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stressResult.districts.filter((d) => {
      if (regionFilter !== 'All' && d.region !== regionFilter) return false;
      if (!q) return true;
      return (
        d.districtName.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.severityTier.toLowerCase().includes(q)
      );
    });
  }, [stressResult.districts, regionFilter, searchQuery]);

  const handleExportCsv = () => {
    const csv = buildStressTestCsv(stressResult);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-macro-stress-test-${preset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activePresetMeta = SHOCK_PRESETS.find((p) => p.id === preset);

  const { context: spatialContext } = useDistrictSpatialContext(selectedDistrictId, analytics);

  return (
    <div className="space-y-6">
      <SpatialContextStrip context={spatialContext} workspaceFocus="risk" />
      {/* Header & Mode Switch */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {viewMode === 'stress'
              ? 'Spatial Leontief-Contagion Simulator · 26-District Adjacency Graph · Climate, Trade & Inflation Shocks'
              : 'AP Clean Energy Policy 4.0 (POL-CE-2024) · Rayalaseema Pumped-Hydro Storage · Kakinada–Vizag Green Hydrogen'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {viewMode === 'stress'
              ? 'Macro-Shock & Spatial Resilience Stress Lab'
              : 'Clean Energy Grid, Pumped-Hydro & Green H2 Studio'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('stress')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'stress'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Macro-Shock Stress
            </button>
            <button
              type="button"
              onClick={() => setViewMode('energy')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'energy'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Clean Energy &amp; Green H2
            </button>
          </div>

          {viewMode === 'stress' && (
            <>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Shock
              </button>
              <button
                type="button"
                onClick={onOpenCapitalOptimizer}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Open Capital Optimizer
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export Stress CSV
              </button>
            </>
          )}
        </div>
      </div>

      {viewMode === 'energy' ? (
        <CleanEnergyGridPanel
          analytics={analytics}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={onSelectDistrict}
          onApplyEnergyShield={handleApplyEnergyShield}
        />
      ) : (
        <>
          {appliedEnergyShield && (
            <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
              <div className="text-emerald-900 dark:text-emerald-200">
                <span className="font-semibold">Clean-Energy Grid Shield Active:</span> Applied{' '}
                <span className="font-mono tabular-nums font-semibold">
                  -{appliedEnergyShield.shieldPct.toFixed(1)}%
                </span>{' '}
                energy-inflation shock dampening from <span className="font-medium">{appliedEnergyShield.presetLabel}</span>.
              </div>
              <button
                type="button"
                onClick={() => applyPreset('input_inflation_spike')}
                className="text-emerald-800 dark:text-emerald-300 hover:underline font-medium whitespace-nowrap self-start sm:self-auto"
              >
                Compare Unshielded Energy Shock
              </button>
            </div>
          )}

      {/* Shock Preset Bar & Sector/Contagion Parameters */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Stress Scenario Preset
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {activePresetMeta
                ? activePresetMeta.description
                : 'Custom sectoral GVA shock and spatial spillover configuration.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg self-start xl:self-auto">
            {SHOCK_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  preset === p.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="agri-shock" className="font-medium text-slate-700 dark:text-slate-300">
                Agriculture Shock
              </label>
              <span className="font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
                -{agriShockPct.toFixed(0)}%
              </span>
            </div>
            <input
              id="agri-shock"
              type="range"
              min={0}
              max={35}
              step={1}
              value={agriShockPct}
              onChange={(e) => {
                setPreset('custom');
                setAgriShockPct(Number(e.target.value));
              }}
              className="w-full accent-red-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="ind-shock" className="font-medium text-slate-700 dark:text-slate-300">
                Industry Shock
              </label>
              <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                -{industryShockPct.toFixed(0)}%
              </span>
            </div>
            <input
              id="ind-shock"
              type="range"
              min={0}
              max={35}
              step={1}
              value={industryShockPct}
              onChange={(e) => {
                setPreset('custom');
                setIndustryShockPct(Number(e.target.value));
              }}
              className="w-full accent-amber-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="serv-shock" className="font-medium text-slate-700 dark:text-slate-300">
                Services Shock
              </label>
              <span className="font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
                -{servicesShockPct.toFixed(0)}%
              </span>
            </div>
            <input
              id="serv-shock"
              type="range"
              min={0}
              max={35}
              step={1}
              value={servicesShockPct}
              onChange={(e) => {
                setPreset('custom');
                setServicesShockPct(Number(e.target.value));
              }}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="rho-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Spatial Contagion (ρ)
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {spatialContagionRho.toFixed(2)}
              </span>
            </div>
            <input
              id="rho-slider"
              type="range"
              min={0}
              max={0.45}
              step={0.02}
              value={spatialContagionRho}
              onChange={(e) => setSpatialContagionRho(Number(e.target.value))}
              className="w-full accent-slate-700 dark:accent-slate-300"
            />
          </div>

          <div>
            <label
              htmlFor="epicenter-select"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Epicenter Region
            </label>
            <select
              id="epicenter-select"
              value={targetRegion}
              onChange={(e) => setTargetRegion(e.target.value as 'All' | RegionName)}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="All">Statewide (All 26 Districts)</option>
              <option value="Coastal Andhra">Coastal Andhra Epicenter</option>
              <option value="North Andhra">North Andhra Epicenter</option>
              <option value="Rayalaseema">Rayalaseema Epicenter</option>
            </select>
          </div>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Statewide GDDP at Risk (Direct + Spillover)
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
            {formatInrCrore(stressResult.totalGddpAtRiskCr)}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            -{stressResult.stateGddpLossPct.toFixed(2)}% of baseline state GDDP
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            2-Hop Spatial Network Spillover
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(stressResult.totalSpilloverLossCr)}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400 font-medium">
            {stressResult.spilloverSharePct.toFixed(1)}% of total loss via neighbor graph
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Estimated Fiscal Stabilization Package
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(stressResult.totalReliefPackageCr)}
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Equity-weighted relief cushion across 26 districts
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Weighted Recovery Horizon
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {stressResult.avgRecoveryMonths.toFixed(1)} mo
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {stressResult.severeDistrictCount} district{stressResult.severeDistrictCount === 1 ? '' : 's'} in Severe tier (&ge;10% loss)
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Top 12 Exposed Districts — Direct Impact vs Spatial Contagion
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Decomposes each district&apos;s GDDP drawdown into local sectoral shock and 2-hop adjacency network contagion (₹ Cr)
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top12ChartData} margin={{ top: 8, right: 16, left: 6, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  height={48}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `₹${(Number(v) / 1000).toFixed(1)}k`}
                  width={56}
                />
                <Tooltip
                  formatter={(val, name) => [formatInrCrore(Number(val ?? 0)), String(name ?? '')]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="directLossCr"
                  name="Direct Sectoral Loss"
                  stackId="loss"
                  fill="#dc2626"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="spilloverLossCr"
                  name="Spatial Spillover Loss"
                  stackId="loss"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Macro-Region Exposure &amp; Relief Requirement
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Compares regional % GDDP loss and required fiscal stabilization envelope
            </p>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stressResult.regionalSummary}
                margin={{ top: 6, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis dataKey="region" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} width={42} />
                <Tooltip
                  formatter={(val) => [`-${Number(val ?? 0).toFixed(2)}%`, 'Regional GDDP Loss']}
                />
                <Bar
                  dataKey="totalLossPct"
                  name="Total GDDP Loss %"
                  fill="#dc2626"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {stressResult.regionalSummary.map((r) => (
              <div key={r.region} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium text-slate-900 dark:text-slate-100">{r.region}</span>
                  <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                    · -{r.totalLossPct.toFixed(2)}% GDDP
                  </span>
                </div>
                <div className="font-mono tabular-nums text-right">
                  <span className="font-semibold text-red-700 dark:text-red-400">
                    {formatInrCrore(r.totalLossCr)}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                    · Relief {formatInrCrore(r.reliefNeedCr)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Full 26-District Stress Impact Ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-slate-500" />
              26-District Vulnerability, Resilience &amp; Relief Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ranked by total GDDP at risk; resilience scores reflect irrigation coverage, sectoral diversification, infrastructure readiness, and rainfall stability.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter districts or severity..."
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

        {filteredDistricts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No districts match your current search or region filter.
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
                  <th className="py-2.5 px-3 text-left font-medium">Severity</th>
                  <th className="py-2.5 px-3 text-right font-medium">Direct Loss</th>
                  <th className="py-2.5 px-3 text-right font-medium">Spillover</th>
                  <th className="py-2.5 px-3 text-right font-medium">Total At Risk</th>
                  <th className="py-2.5 px-3 text-right font-medium">PCI Drawdown</th>
                  <th className="py-2.5 px-3 text-right font-medium">Resilience</th>
                  <th className="py-2.5 px-3 text-right font-medium">Recovery</th>
                  <th className="py-2.5 px-4 text-right font-medium">Relief Need</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredDistricts.map((row) => {
                  const isSelected = row.districtId === selectedDistrictId;
                  const tierColor =
                    row.severityTier === 'Severe'
                      ? 'text-red-700 dark:text-red-400 font-semibold'
                      : row.severityTier === 'Elevated'
                      ? 'text-amber-700 dark:text-amber-400 font-semibold'
                      : row.severityTier === 'Moderate'
                      ? 'text-sky-700 dark:text-sky-400 font-medium'
                      : 'text-emerald-700 dark:text-emerald-400 font-medium';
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
                            {row.region} · {row.devClass}
                          </div>
                        </button>
                      </td>
                      <td className={`py-2.5 px-3 ${tierColor}`}>{row.severityTier}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatInrCrore(row.directLossCr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                        {formatInrCrore(row.spilloverLossCr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
                        {formatInrCrore(row.totalLossCr)}{' '}
                        <span className="font-normal text-slate-400">(-{row.totalLossPct.toFixed(1)}%)</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        -{formatInr(row.pciDrawdownRs)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.resilienceScore.toFixed(1)}/100
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.recoveryMonths.toFixed(1)} mo
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {formatInrCrore(row.reliefNeedCr)}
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
