import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bookmark, Cloud, HardDrive, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import type { ComputedDistrictAnalytics } from '../types/economic';
import { useFirebase } from '../contexts/FirebaseContext';
import { useDistrictSpatialContext } from '../hooks/useSpatialContext';
import { SpatialContextStrip } from './gis/SpatialContextStrip';
import { DigitalTwinGovernancePanel } from './twin/DigitalTwinGovernancePanel';
import { Phase6PolicySimPanel } from './phase6/Phase6PolicySimPanel';
import {
  deleteScenarioFromCloud,
  listUserScenarios,
  saveScenarioToCloud,
} from '../services/firestoreService';
import {
  formatInr,
  formatInrCrore,
  simulateDistrictDigitalTwin,
  type TwinScenarioParams,
} from '../utils/analytics';
import { runDistrictEtsWalkForward } from '../ml/anomalyGnnForecast';
import { SwarnaAndhra2047Panel } from './SwarnaAndhra2047Panel';

interface DigitalTwinModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}

interface SavedScenario {
  id: string;
  label: string;
  districtId: string;
  districtName: string;
  params: TwinScenarioParams;
  gddp2034Cr: number;
  gddp2047Cr: number;
  pci2047Rs: number;
  savedAt: string;
  source: 'cloud' | 'local';
}

const PRESETS: Record<'baseline' | 'optimistic' | 'constrained', TwinScenarioParams> = {
  baseline: {
    scenarioPreset: 'baseline',
    industrialBoostPct: 0,
    agriProductivityBoostPct: 0,
    infraConnectivityBoost: 5,
    populationGrowthPct: 0.75,
  },
  optimistic: {
    scenarioPreset: 'optimistic',
    industrialBoostPct: 2.4,
    agriProductivityBoostPct: 1.6,
    infraConnectivityBoost: 18,
    populationGrowthPct: 0.65,
  },
  constrained: {
    scenarioPreset: 'constrained',
    industrialBoostPct: -1.5,
    agriProductivityBoostPct: -0.9,
    infraConnectivityBoost: 0,
    populationGrowthPct: 0.9,
  },
};

const STORAGE_KEY = 'ap_econ_saved_scenarios_v1';

export const DigitalTwinModule: React.FC<DigitalTwinModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
}) => {
  const { authReady, user } = useFirebase();
  const isCloudSignedIn = Boolean(authReady && user?.emailVerified);

  const [twinView, setTwinView] = useState<'district' | 'statewide'>('district');
  const [params, setParams] = useState<TwinScenarioParams>(PRESETS.optimistic);
  const [etsHorizon, setEtsHorizon] = useState<number>(5);
  const [scenarioNameInput, setScenarioNameInput] = useState('');
  const [savingScenario, setSavingScenario] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Array<Partial<SavedScenario>>;
      return parsed.map((s) => ({
        id: s.id ?? `sc-${Date.now()}`,
        label: s.label ?? 'Saved Scenario',
        districtId: s.districtId ?? 'visakhapatnam',
        districtName: s.districtName ?? 'Andhra Pradesh',
        params: s.params ?? PRESETS.baseline,
        gddp2034Cr: s.gddp2034Cr ?? 0,
        gddp2047Cr: s.gddp2047Cr ?? 0,
        pci2047Rs: s.pci2047Rs ?? 0,
        savedAt: s.savedAt ?? '',
        source: 'local',
      }));
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!authReady) return;
    if (user?.emailVerified) {
      let active = true;
      setCloudError(null);
      listUserScenarios(user.uid)
        .then((rows) => {
          if (!active) return;
          setSavedScenarios(
            rows.map((r) => ({
              id: r.id,
              label: r.label,
              districtId: r.districtId,
              districtName: r.districtName,
              params: {
                scenarioPreset: r.scenarioPreset,
                industrialBoostPct: r.industrialBoostPct,
                agriProductivityBoostPct: r.agriProductivityBoostPct,
                infraConnectivityBoost: r.infraConnectivityBoost,
                populationGrowthPct: r.populationGrowthPct,
              },
              gddp2034Cr: r.gddp2034Cr,
              gddp2047Cr: r.gddp2047Cr,
              pci2047Rs: r.pci2047Rs,
              savedAt: r.createdAt
                ? r.createdAt.toDate().toLocaleDateString('en-IN')
                : 'Cloud',
              source: 'cloud',
            }))
          );
        })
        .catch((err) => {
          if (!active) return;
          setCloudError(err instanceof Error ? err.message : 'Unable to load cloud scenarios.');
        });
      return () => {
        active = false;
      };
    } else {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as SavedScenario[];
          setSavedScenarios(parsed.map((s) => ({ ...s, source: 'local' })));
        } else {
          setSavedScenarios([]);
        }
      } catch {
        setSavedScenarios([]);
      }
    }
  }, [authReady, user]);

  useEffect(() => {
    if (isCloudSignedIn) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScenarios));
    } catch {
      // ignore storage quota errors
    }
  }, [savedScenarios, isCloudSignedIn]);

  const selected = useMemo(
    () => analytics.find((a) => a.district.id === selectedDistrictId) ?? analytics[0],
    [analytics, selectedDistrictId]
  );

  const projections = useMemo(
    () => simulateDistrictDigitalTwin(selected.district, params),
    [selected.district, params]
  );

  const etsResult = useMemo(
    () => runDistrictEtsWalkForward(selected.district, etsHorizon),
    [selected.district, etsHorizon]
  );

  const etsChartData = useMemo(
    () =>
      etsResult.series.map((pt) => ({
        ...pt,
        band95Spread: Math.max(0, pt.upper95Cr - pt.lower95Cr),
        band80Spread: Math.max(0, pt.upper80Cr - pt.lower80Cr),
      })),
    [etsResult]
  );

  const pt2025 = projections.find((p) => p.year === 2025)!;
  const pt2034 = projections.find((p) => p.year === 2034)!;
  const pt2047 = projections.find((p) => p.year === 2047)!;

  const delta2034Pct = pt2034.baselineGddpCr > 0
    ? ((pt2034.simulatedGddpCr - pt2034.baselineGddpCr) / pt2034.baselineGddpCr) * 100
    : 0;
  const delta2047Pct = pt2047.baselineGddpCr > 0
    ? ((pt2047.simulatedGddpCr - pt2047.baselineGddpCr) / pt2047.baselineGddpCr) * 100
    : 0;

  const applyPreset = (preset: 'baseline' | 'optimistic' | 'constrained') => {
    setParams(PRESETS[preset]);
  };

  const updateParam = <K extends keyof TwinScenarioParams>(key: K, value: TwinScenarioParams[K]) => {
    setParams((prev) => ({
      ...prev,
      scenarioPreset: 'custom',
      [key]: value,
    }));
  };

  const handleSaveScenario = async () => {
    const label =
      scenarioNameInput.trim() ||
      `${selected.district.name} · ${params.scenarioPreset.toUpperCase()} (${new Date().toLocaleDateString('en-IN')})`;
    setCloudError(null);

    if (isCloudSignedIn && user) {
      setSavingScenario(true);
      try {
        const created = await saveScenarioToCloud({
          ownerId: user.uid,
          label,
          districtId: selected.district.id,
          districtName: selected.district.name,
          params,
          gddp2034Cr: pt2034.simulatedGddpCr,
          gddp2047Cr: pt2047.simulatedGddpCr,
          pci2047Rs: pt2047.simulatedPciRs,
        });
        const next: SavedScenario = {
          id: created.id,
          label: created.label,
          districtId: created.districtId,
          districtName: created.districtName,
          params,
          gddp2034Cr: created.gddp2034Cr,
          gddp2047Cr: created.gddp2047Cr,
          pci2047Rs: created.pci2047Rs,
          savedAt: 'Just now',
          source: 'cloud',
        };
        setSavedScenarios((prev) => [next, ...prev].slice(0, 25));
        setScenarioNameInput('');
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Unable to save scenario to Firestore.');
      } finally {
        setSavingScenario(false);
      }
      return;
    }

    const next: SavedScenario = {
      id: `sc-${Date.now()}`,
      label,
      districtId: selected.district.id,
      districtName: selected.district.name,
      params,
      gddp2034Cr: pt2034.simulatedGddpCr,
      gddp2047Cr: pt2047.simulatedGddpCr,
      pci2047Rs: pt2047.simulatedPciRs,
      savedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      source: 'local',
    };
    setSavedScenarios((prev) => [next, ...prev].slice(0, 8));
    setScenarioNameInput('');
  };

  const removeScenario = async (id: string) => {
    setCloudError(null);
    if (isCloudSignedIn) {
      try {
        await deleteScenarioFromCloud(id);
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Unable to delete cloud scenario.');
        return;
      }
    }
    setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
  };

  const restoreScenario = (sc: SavedScenario) => {
    if (sc.districtId) onSelectDistrict(sc.districtId);
    setParams(sc.params);
  };

  const { context: spatialContext } = useDistrictSpatialContext(selectedDistrictId, analytics);

  return (
    <div className="space-y-6">
      <SpatialContextStrip context={spatialContext} workspaceFocus="digital-twin" />
      <DigitalTwinGovernancePanel analytics={analytics} selectedDistrictId={selectedDistrictId} />
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Forecasting &amp; Economic Digital Twin · Chapters 21, 28 &amp; 30 · Conditional 2034 &amp; 2047 Scenarios
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            District Economic Digital Twin &amp; Swarna Andhra 2047 Simulator
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setTwinView('district')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                twinView === 'district'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              District Twin &amp; ETS
            </button>
            <button
              type="button"
              onClick={() => setTwinView('statewide')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                twinView === 'statewide'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Swarna Andhra @ 2047 (Statewide)
            </button>
          </div>

          {twinView === 'district' && (
            <>
              <select
                aria-label="Select district for Digital Twin"
                value={selectedDistrictId}
                onChange={(e) => onSelectDistrict(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {analytics.map((a) => (
                  <option key={a.district.id} value={a.district.id}>
                    {a.district.name} ({a.district.region})
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
                {(['constrained', 'baseline', 'optimistic'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                      params.scenarioPreset === preset
                        ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {twinView === 'statewide' ? (
        <SwarnaAndhra2047Panel
          analytics={analytics}
          selectedDistrictId={selectedDistrictId}
          onInspectDistrict={(id) => {
            onSelectDistrict(id);
            setTwinView('district');
          }}
        />
      ) : (
      <>
      {/* Milestone Output Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">2025 Baseline GDDP</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(pt2025.simulatedGddpCr)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            PCI: {formatInr(pt2025.simulatedPciRs)} · Historical Anchor
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">2034 Modelled Scenario GDDP</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {formatInrCrore(pt2034.simulatedGddpCr)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            vs Baseline: {delta2034Pct >= 0 ? '+' : ''}
            {delta2034Pct.toFixed(1)}% · Band {formatInrCrore(pt2034.lowerBandCr)}–{formatInrCrore(pt2034.upperBandCr)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">2047 Long-Term Scenario GDDP</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {formatInrCrore(pt2047.simulatedGddpCr)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            vs Baseline: {delta2047Pct >= 0 ? '+' : ''}
            {delta2047Pct.toFixed(1)}% · Conditional Model
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">2047 Projected Per Capita Income</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatInr(pt2047.simulatedPciRs)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Pop. Growth: {params.populationGrowthPct}%/yr · {params.scenarioPreset}
          </p>
        </div>
      </div>

      {/* Main Split: Charts (8 cols) + Interactive What-If Controls (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {/* GDDP Fan Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  {selected.district.name}: 2019–2047 GDDP Trajectory &amp; Prediction Interval
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Vertical divider marks 2025 historical baseline boundary; post-2025 values are user-configured conditional scenarios
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">INR Crore</span>
            </div>

            <div className="h-76 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={projections} margin={{ top: 10, right: 16, left: 6, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" vertical={false} />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => (v >= 100000 ? `${(v / 100000).toFixed(1)}L` : `${Math.round(v / 1000)}k`)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown, name: unknown, item: { payload?: { lowerBandCr?: number; upperBandCr?: number } }) => {
                      if (String(name) === 'Uncertainty Base') return null;
                      if (String(name) === 'Prediction Uncertainty Band' && item?.payload) {
                        const lo = item.payload.lowerBandCr ?? 0;
                        const hi = item.payload.upperBandCr ?? 0;
                        return [`${formatInrCrore(lo)} – ${formatInrCrore(hi)}`, 'Prediction Interval'];
                      }
                      return [formatInrCrore(Number(val)), String(name)];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <ReferenceLine x={2025} stroke="#64748b" strokeDasharray="4 4" label={{ value: '2025 Baseline', position: 'top', fill: '#64748b', fontSize: 10 }} />
                  <ReferenceLine x={2034} stroke="#cbd5e1" strokeDasharray="3 3" />
                  <Area
                    type="monotone"
                    dataKey="lowerBandCr"
                    name="Uncertainty Base"
                    stackId="uncertaintyBand"
                    stroke="none"
                    fill="transparent"
                    fillOpacity={0}
                    legendType="none"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="bandSpreadCr"
                    name="Prediction Uncertainty Band"
                    stackId="uncertaintyBand"
                    stroke="none"
                    fill="#1d4ed8"
                    fillOpacity={0.14}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="baselineGddpCr"
                    name="Baseline Trend"
                    stroke="#64748b"
                    strokeWidth={1.8}
                    strokeDasharray="5 4"
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="simulatedGddpCr"
                    name="Simulated Digital Twin"
                    stroke="#1d4ed8"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Sectoral Structural Transformation Area Chart (Chapter 28.5) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Sectoral Transformation Pathway (2019–2047 GVA Shares %)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Recalculated dynamically from component sector GVA trajectories so shares remain 100% consistent (Chapter 28.5)
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                2047 Split: {pt2047.agriSharePct}% / {pt2047.industrySharePct}% / {pt2047.servicesSharePct}%
              </span>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={projections} margin={{ top: 6, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" vertical={false} />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown) => `${val}%`}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area type="monotone" dataKey="agriSharePct" name="Agriculture %" stackId="1" stroke="#059669" fill="#059669" fillOpacity={0.65} />
                  <Area type="monotone" dataKey="industrySharePct" name="Industry %" stackId="1" stroke="#1d4ed8" fill="#1d4ed8" fillOpacity={0.7} />
                  <Area type="monotone" dataKey="servicesSharePct" name="Services %" stackId="1" stroke="#64748b" fill="#64748b" fillOpacity={0.6} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Right Column: What-If Controls & Saved Scenarios */}
        <div className="xl:col-span-4 space-y-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  What-If Policy &amp; Growth Levers
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  User-defined scenario assumptions (not an official forecast)
                </p>
              </div>
              <button
                type="button"
                onClick={() => applyPreset('baseline')}
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                title="Reset to Baseline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">Industrial Growth Impulse</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {params.industrialBoostPct >= 0 ? '+' : ''}
                    {params.industrialBoostPct.toFixed(1)} pp
                  </span>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={4}
                  step={0.2}
                  value={params.industrialBoostPct}
                  onChange={(e) => updateParam('industrialBoostPct', parseFloat(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">Agri Productivity Impulse</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {params.agriProductivityBoostPct >= 0 ? '+' : ''}
                    {params.agriProductivityBoostPct.toFixed(1)} pp
                  </span>
                </div>
                <input
                  type="range"
                  min={-1.5}
                  max={3}
                  step={0.1}
                  value={params.agriProductivityBoostPct}
                  onChange={(e) => updateParam('agriProductivityBoostPct', parseFloat(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">Logistics &amp; Infra Upgrade</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    +{params.infraConnectivityBoost} pts
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={1}
                  value={params.infraConnectivityBoost}
                  onChange={(e) => updateParam('infraConnectivityBoost', parseInt(e.target.value, 10))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">Annual Population Growth</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {params.populationGrowthPct.toFixed(2)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1.4}
                  step={0.05}
                  value={params.populationGrowthPct}
                  onChange={(e) => updateParam('populationGrowthPct', parseFloat(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <input
                type="text"
                value={scenarioNameInput}
                onChange={(e) => setScenarioNameInput(e.target.value)}
                placeholder="Scenario label (e.g., VCIC Corridor Push)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleSaveScenario}
                disabled={savingScenario}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-colors"
              >
                {savingScenario ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5" />
                )}
                {savingScenario
                  ? 'Saving to Firestore...'
                  : isCloudSignedIn
                  ? 'Save Snapshot to Cloud'
                  : 'Save Scenario Snapshot'}
              </button>
              {cloudError && (
                <p className="text-[11px] text-red-600 dark:text-red-400">{cloudError}</p>
              )}
            </div>
          </div>

          {/* Saved Scenarios Comparison */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Saved Scenarios ({savedScenarios.length})
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isCloudSignedIn ? (
                  <>
                    <Cloud className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    Firestore
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3 h-3" />
                    Local
                  </>
                )}
              </span>
            </div>
            {savedScenarios.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {isCloudSignedIn
                  ? 'Save custom scenario runs above to persist 2034 and 2047 trajectories in your Firebase account.'
                  : 'Save custom scenario runs above to benchmark trajectories locally, or sign in to sync across devices.'}
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {savedScenarios.map((sc) => (
                  <div
                    key={sc.id}
                    className="pb-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0 flex items-start justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => restoreScenario(sc)}
                      className="min-w-0 text-left group flex-1"
                      title="Load scenario assumptions"
                    >
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate">
                        {sc.label}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        2034: {formatInrCrore(sc.gddp2034Cr)} · 2047: {formatInrCrore(sc.gddp2047Cr)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeScenario(sc.id)}
                      className="p-1 text-slate-400 hover:text-red-600 transition-colors shrink-0"
                      aria-label="Delete saved scenario"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Phase 4: Statistical Holt's Damped-Trend ETS Walk-Forward Backtest & Empirical Forecast */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Statistical Time-Series Forecasting · Expanding-Window Walk-Forward Validation (Chapter 21)
            </p>
            <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
              {selected.district.name}: {etsResult.modelName} — Backtest &amp; 2026–{2025 + etsHorizon} Empirical Intervals
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Separate from the conditional 2047 scenario simulator above: grid-searched smoothing parameters on 2019–2025 history with out-of-sample walk-forward error calibration.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-slate-500 dark:text-slate-400">Horizon</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              {[3, 5, 7, 10].map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setEtsHorizon(yr)}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap ${
                    etsHorizon === yr
                      ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {yr}Y
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ETS Validation KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/40">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Fitted (α / β / φ)</p>
            <p className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {etsResult.alpha} / {etsResult.beta} / {etsResult.phi}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">SSE Grid-Searched</p>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/40">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Walk-Forward MAPE</p>
            <p className="mt-1 text-sm font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
              {etsResult.backtestMapePct.toFixed(2)}%
            </p>
            <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              Naive Drift: {etsResult.naiveDriftMapePct.toFixed(2)}%
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/40">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Walk-Forward MAE</p>
            <p className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatInrCrore(etsResult.backtestMaeCr)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">1-Step Out-of-Sample</p>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/40">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Walk-Forward RMSE</p>
            <p className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatInrCrore(etsResult.backtestRmseCr)}
            </p>
            <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              σ = {formatInrCrore(etsResult.residualStdCr)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-950/40 col-span-2 lg:col-span-1">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {2025 + etsHorizon} ETS Point Forecast
            </p>
            <p className="mt-1 text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatInrCrore(etsResult.series[etsResult.series.length - 1]?.forecastCr ?? 0)}
            </p>
            <p className="mt-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              95% CI Widening √h
            </p>
          </div>
        </div>

        {/* ETS Chart + Walk-Forward Backtest Audit Table */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7">
            <div className="h-68 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={etsChartData} margin={{ top: 10, right: 16, left: 6, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" vertical={false} />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => (v >= 100000 ? `${(v / 100000).toFixed(1)}L` : `${Math.round(v / 1000)}k`)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown, name: unknown, item: { payload?: { lower80Cr?: number; upper80Cr?: number; lower95Cr?: number; upper95Cr?: number } }) => {
                      if (String(name) === 'Base95' || String(name) === 'Base80') return null;
                      if (String(name) === '95% Prediction Interval' && item?.payload) {
                        return [
                          `${formatInrCrore(item.payload.lower95Cr ?? 0)} – ${formatInrCrore(item.payload.upper95Cr ?? 0)}`,
                          '95% Interval',
                        ];
                      }
                      if (String(name) === '80% Prediction Interval' && item?.payload) {
                        return [
                          `${formatInrCrore(item.payload.lower80Cr ?? 0)} – ${formatInrCrore(item.payload.upper80Cr ?? 0)}`,
                          '80% Interval',
                        ];
                      }
                      return [formatInrCrore(Number(val)), String(name)];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <ReferenceLine
                    x={2025}
                    stroke="#64748b"
                    strokeDasharray="4 4"
                    label={{ value: 'Forecast Origin', position: 'top', fill: '#64748b', fontSize: 10 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="lower95Cr"
                    name="Base95"
                    stackId="ets95"
                    stroke="none"
                    fill="transparent"
                    fillOpacity={0}
                    legendType="none"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="band95Spread"
                    name="95% Prediction Interval"
                    stackId="ets95"
                    stroke="none"
                    fill="#1d4ed8"
                    fillOpacity={0.11}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="lower80Cr"
                    name="Base80"
                    stackId="ets80"
                    stroke="none"
                    fill="transparent"
                    fillOpacity={0}
                    legendType="none"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="band80Spread"
                    name="80% Prediction Interval"
                    stackId="ets80"
                    stroke="none"
                    fill="#1d4ed8"
                    fillOpacity={0.2}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="actualCr"
                    name="Historical GDDP"
                    stroke="#0f172a"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="forecastCr"
                    name="ETS Fitted / Forecast"
                    stroke="#1d4ed8"
                    strokeWidth={2.2}
                    strokeDasharray="4 3"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="xl:col-span-5 overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-3">Backtest Yr</th>
                  <th className="py-2.5 px-3 text-right">Actual</th>
                  <th className="py-2.5 px-3 text-right">1-Step ETS</th>
                  <th className="py-2.5 px-3 text-right">Error</th>
                  <th className="py-2.5 px-3 text-right">APE %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                {etsResult.backtestPoints.map((bt) => (
                  <tr key={bt.year}>
                    <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200">{bt.year}</td>
                    <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">
                      {formatInrCrore(bt.actualCr)}
                    </td>
                    <td className="py-2 px-3 text-right text-blue-700 dark:text-blue-400">
                      {formatInrCrore(bt.predictedCr)}
                    </td>
                    <td
                      className={`py-2 px-3 text-right ${
                        bt.errorCr >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {bt.errorCr >= 0 ? '+' : ''}
                      {bt.errorCr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                      {bt.absPctError.toFixed(2)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/30 border-t border-slate-100 dark:border-slate-800">
              Expanding-window origin: parameters re-estimated strictly on history prior to each test year.
            </p>
          </div>
        </div>
      </div>
      </>
      )}

      <Phase6PolicySimPanel districtId={selectedDistrictId} />
    </div>
  );
};
