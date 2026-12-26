import React, { useMemo, useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Download,
  Leaf,
  Route,
  Search,
  Ship,
  Train,
  Truck,
} from 'lucide-react';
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
import type { ComputedDistrictAnalytics } from '../types/economic';
import {
  AP_GATEWAY_PORTS,
  COMMODITY_PROFILE_META,
  CORRIDOR_SCENARIO_META,
  FREIGHT_MODE_META,
  logisticsNetworkToCsv,
  optimizeLogisticsNetwork,
  type CommodityProfile,
  type CorridorScenarioId,
  type FreightMode,
} from '../utils/logisticsNetworkEngine';
import { formatInrCrore } from '../utils/analytics';

interface LogisticsNetworkPanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}

const MODE_ORDER: FreightMode[] = ['highway_truck', 'rail_intermodal', 'coastal_hybrid'];
const SCENARIO_ORDER: CorridorScenarioId[] = [
  'baseline',
  'machilipatnam_upgrade',
  'dfc_rail_electrification',
  'vizag_port_congestion',
  'rayalaseema_expressway',
];

export const LogisticsNetworkPanel: React.FC<LogisticsNetworkPanelProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
}) => {
  const [mode, setMode] = useState<FreightMode>('rail_intermodal');
  const [commodityProfile, setCommodityProfile] = useState<CommodityProfile>('auto_electronics');
  const [corridorScenario, setCorridorScenario] = useState<CorridorScenarioId>('baseline');
  const [cargoTonnes, setCargoTonnes] = useState<number>(1200);
  const [distanceFrictionBeta, setDistanceFrictionBeta] = useState<number>(1.85);
  const [disruptedPortIds, setDisruptedPortIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [regionFilter, setRegionFilter] = useState<string>('All');

  const result = useMemo(
    () =>
      optimizeLogisticsNetwork(analytics, {
        originDistrictId: selectedDistrictId,
        mode,
        commodityProfile,
        cargoTonnes,
        distanceFrictionBeta,
        corridorScenario,
        disruptedPortIds,
      }),
    [
      analytics,
      selectedDistrictId,
      mode,
      commodityProfile,
      cargoTonnes,
      distanceFrictionBeta,
      corridorScenario,
      disruptedPortIds,
    ]
  );

  const toggleDisruptedPort = (portId: string) => {
    setDisruptedPortIds((prev) => {
      if (prev.includes(portId)) return prev.filter((id) => id !== portId);
      if (prev.length >= 3) return prev;
      return [...prev, portId];
    });
  };

  const portChartData = useMemo(
    () =>
      result.ports.map((p) => ({
        port: p.shortName,
        baselineShare: p.baselineSharePct,
        activeShare: p.hinterlandSharePct,
        tonnageMtpa: p.capturedTonnageMtpa,
        utilizationPct: p.capacityUtilizationPct,
      })),
    [result.ports]
  );

  const modeChartData = useMemo(
    () =>
      result.modeComparisons.map((m) => ({
        mode: m.shortLabel,
        costPerTonneRs: m.costPerTonneRs,
        co2KgPerTonne: m.co2KgPerTonne,
        transitHours: m.transitHours,
      })),
    [result.modeComparisons]
  );

  const filteredDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.districts.filter((d) => {
      const regionOk = regionFilter === 'All' || d.region === regionFilter;
      const queryOk =
        !q ||
        d.districtName.toLowerCase().includes(q) ||
        d.primaryPortName.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q);
      return regionOk && queryOk;
    });
  }, [result.districts, searchQuery, regionFilter]);

  const activeModeRow = useMemo(
    () => result.modeComparisons.find((m) => m.mode === mode) ?? result.modeComparisons[0],
    [result.modeComparisons, mode]
  );

  const handleDownloadCsv = () => {
    const csv = logisticsNetworkToCsv(result);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-freight-gravity-${corridorScenario}-${mode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Control Studio Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Multimodal Freight Gravity &amp; 4-Port Hinterland Optimizer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Exact Dijkstra shortest-path corridor routing over AP&apos;s 26-district contiguity network coupled with Huff Spatial Gravity market-share assignment.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Freight Matrix (.csv)
          </button>
        </div>

        {/* Corridor Scenario Selector */}
        <div>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
            Corridor Upgrade &amp; Stress Scenario
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {SCENARIO_ORDER.map((sid) => {
              const meta = CORRIDOR_SCENARIO_META[sid];
              const active = corridorScenario === sid;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => setCorridorScenario(sid)}
                  className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-colors ${
                    active
                      ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <p className="font-semibold truncate">{meta.shortLabel}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {meta.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode, Commodity, Origin & Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 pt-1">
          <div>
            <label
              htmlFor="logistics-origin"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Origin Dispatch District
            </label>
            <select
              id="logistics-origin"
              value={selectedDistrictId}
              onChange={(e) => onSelectDistrict(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {analytics.map((a) => (
                <option key={a.district.id} value={a.district.id}>
                  {a.district.name} ({a.district.region})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="logistics-commodity"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Commodity Class
            </label>
            <select
              id="logistics-commodity"
              value={commodityProfile}
              onChange={(e) => setCommodityProfile(e.target.value as CommodityProfile)}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {(Object.keys(COMMODITY_PROFILE_META) as CommodityProfile[]).map((k) => (
                <option key={k} value={k}>
                  {COMMODITY_PROFILE_META[k].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Shipment Load</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {cargoTonnes.toLocaleString('en-IN')} t
              </span>
            </div>
            <input
              type="range"
              min={100}
              max={10000}
              step={100}
              value={cargoTonnes}
              onChange={(e) => setCargoTonnes(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer mt-1.5"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Huff Distance Friction (β)</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {distanceFrictionBeta.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={1.2}
              max={2.6}
              step={0.05}
              value={distanceFrictionBeta}
              onChange={(e) => setDistanceFrictionBeta(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer mt-1.5"
            />
          </div>
        </div>

        {/* Freight Mode Switch + Port Disruption Toggles */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Active Freight Mode:
            </span>
            {MODE_ORDER.map((m) => {
              const active = mode === m;
              const Icon = m === 'highway_truck' ? Truck : m === 'rail_intermodal' ? Train : Ship;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {FREIGHT_MODE_META[m].shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Port Congestion Override:
            </span>
            {AP_GATEWAY_PORTS.map((port) => {
              const disrupted =
                disruptedPortIds.includes(port.portId) ||
                (corridorScenario === 'vizag_port_congestion' && port.portId === 'port-vsp');
              return (
                <button
                  key={port.portId}
                  type="button"
                  onClick={() => toggleDisruptedPort(port.portId)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    disrupted
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {port.shortName} {disrupted ? '(Congested)' : ''}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Optimal Gateway Port</span>
            <Anchor className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          </div>
          <p className="mt-1.5 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
            {result.optimalPortName}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            {result.optimalRouteDistanceKm} km · {result.originTransitHours} hrs · {result.optimalRouteHops} hops
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Door-to-Port Landed Cost</span>
            <Route className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            ₹{result.originCostPerTonneRs.toLocaleString('en-IN')}/t
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            Batch: ₹{result.originTotalShipmentCostLakhRs.toFixed(1)}L ({result.originLogisticsPctOfValue}% of value)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Statewide Export Freight Bill</span>
            <Train className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(result.stateAnnualFreightBillCr)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            45% Rail Shift saves {formatInrCrore(result.railShiftAnnualSavingsCr)}/yr
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Scope-3 Carbon Footprint</span>
            <Leaf className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {result.originCo2KgPerTonne} kg/t
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            {activeModeRow.co2SavingVsHighwayPct > 0
              ? `-${activeModeRow.co2SavingVsHighwayPct}% vs truck · Rail cuts ${result.railShiftAnnualCo2SavedKt.toLocaleString('en-IN')} kt/yr`
              : `State total: ${result.stateAnnualCo2Kt.toLocaleString('en-IN')} kt CO2/yr`}
          </p>
        </div>
      </div>

      {/* Dijkstra Corridor Path Breadcrumb */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Shortest Corridor Path (Dijkstra Graph Traversal)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Click any intermediate district node along the corridor to inspect its dispatch economics.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            Total Corridor Haul: {result.optimalRouteDistanceKm} km
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {result.optimalRouteDistrictIds.map((distId, idx) => (
            <React.Fragment key={distId}>
              <button
                type="button"
                onClick={() => onSelectDistrict(distId)}
                className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                  distId === selectedDistrictId
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {result.optimalRouteDistrictNames[idx]}
              </button>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </React.Fragment>
          ))}
          <span className="px-2.5 py-1 rounded-md border border-slate-900 dark:border-slate-100 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold inline-flex items-center gap-1.5">
            <Anchor className="w-3 h-3" />
            {result.optimalPortName}
          </span>
        </div>
      </div>

      {/* Charts Row: 4-Port Catchment Share + Intermodal Cost & Carbon Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: 4-Port Hinterland Share */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                4-Port Hinterland Catchment Share (Huff Gravity Model)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Baseline vs active scenario share of Andhra Pradesh&apos;s {result.stateTotalExportMtpa} MTPA estimated seaborne hinterland cargo.
              </p>
            </div>
          </div>

          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={portChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="port" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  unit="%"
                  domain={[0, 60]}
                />
                <Tooltip
                  formatter={(val: unknown, name: unknown) => [
                    `${Number(val ?? 0).toFixed(1)}%`,
                    name === 'baselineShare' ? 'Baseline Share' : 'Active Scenario Share',
                  ]}
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    borderColor: '#cbd5e1',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="baselineShare"
                  name="Baseline Share (%)"
                  fill="#94a3b8"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="activeShare"
                  name="Active Scenario (%)"
                  fill="#1d4ed8"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 4-Port Summary Strip */}
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {result.ports.map((p) => (
              <div
                key={p.portId}
                className="p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40"
              >
                <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {p.shortName}
                </p>
                <p className="font-mono tabular-nums text-sm font-bold text-blue-700 dark:text-blue-400 mt-0.5">
                  {p.hinterlandSharePct}%
                  {p.shareShiftBps !== 0 && (
                    <span
                      className={`ml-1.5 text-[10px] font-medium ${
                        p.shareShiftBps > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {p.shareShiftBps > 0 ? `+${(p.shareShiftBps / 100).toFixed(1)}` : (p.shareShiftBps / 100).toFixed(1)}pp
                    </span>
                  )}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                  {p.capturedTonnageMtpa} / {p.effectiveCapacityMtpa} MTPA ({p.capacityUtilizationPct}%)
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Intermodal Mode Benchmark for Origin District */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Intermodal Mode Economics — {result.originDistrictName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Door-to-port landed freight tariff (₹/tonne) &amp; Scope-3 CO2 intensity over {result.optimalRouteDistanceKm} km to {result.optimalPortName}.
            </p>
          </div>

          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modeChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="mode" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#059669' }} />
                <Tooltip
                  formatter={(val: unknown, name: unknown) => {
                    const n = Number(val ?? 0);
                    if (name === 'costPerTonneRs') return [`₹${n.toLocaleString('en-IN')}/t`, 'Landed Cost'];
                    return [`${n.toFixed(1)} kg/t`, 'Scope-3 CO2'];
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
                  dataKey="costPerTonneRs"
                  name="Cost (₹/t)"
                  fill="#0f172a"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="right"
                  dataKey="co2KgPerTonne"
                  name="CO2 (kg/t)"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            {result.modeComparisons.map((m) => {
              const isSelected = m.mode === mode;
              return (
                <button
                  key={m.mode}
                  type="button"
                  onClick={() => setMode(m.mode)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors ${
                    isSelected
                      ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{m.shortLabel}</p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {m.transitHours} hrs · {m.co2KgPerTonne} kg CO2/t
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      ₹{m.costPerTonneRs.toLocaleString('en-IN')}/t
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      {m.mode === 'highway_truck'
                        ? 'Baseline mode'
                        : m.costSavingVsHighwayPct >= 0
                        ? `Saves ${m.costSavingVsHighwayPct}% cost`
                        : `+${Math.abs(m.costSavingVsHighwayPct)}% vs truck`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 26-District Port-Hinterland & Logistics Competitiveness Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              26-District Port-Hinterland Assignment &amp; Corridor Competitiveness
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any row to set that district as the active dispatch origin and inspect its shortest Dijkstra corridor.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter district or port..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-44"
              />
            </div>
            <select
              aria-label="Filter region"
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
                <th className="py-2.5 px-4">District</th>
                <th className="py-2.5 px-3">Primary Port (Huff %)</th>
                <th className="py-2.5 px-3 text-right">Dijkstra Path</th>
                <th className="py-2.5 px-3 text-right">Transit</th>
                <th className="py-2.5 px-3 text-right">Active Cost</th>
                <th className="py-2.5 px-3 text-right">Rail vs Truck</th>
                <th className="py-2.5 px-3 text-right">CO2 (kg/t)</th>
                <th className="py-2.5 px-4 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDistricts.map((row) => {
                const isSelected = row.districtId === selectedDistrictId;
                const railDelta = row.highwayCostPerTonneRs - row.railCostPerTonneRs;
                return (
                  <tr
                    key={row.districtId}
                    onClick={() => onSelectDistrict(row.districtId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {row.districtName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.region}</p>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {row.primaryPortName}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {row.primaryPortSharePct}% gravity pull
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {row.shortestPathKm} km
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {row.transitHours} h
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      ₹{row.costPerTonneRs.toLocaleString('en-IN')}/t
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          railDelta > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {railDelta > 0
                          ? `-₹${railDelta.toLocaleString('en-IN')}/t`
                          : `+₹${Math.abs(railDelta).toLocaleString('en-IN')}/t`}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {row.co2KgPerTonne}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      {row.logisticsCompetitivenessScore}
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
