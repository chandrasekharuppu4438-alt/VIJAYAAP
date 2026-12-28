import React, { useState } from 'react';
import { Play, AlertCircle } from 'lucide-react';
import { runPhase6PolicySimulation } from '../../services/phase6Api';
import type { Phase6VersionedScenario } from '../../phase6/phase6Types';

interface Phase6PolicySimPanelProps {
  districtId: string;
}

export const Phase6PolicySimPanel: React.FC<Phase6PolicySimPanelProps> = ({ districtId }) => {
  const [policyLever, setPolicyLever] = useState('Industrial & Logistics Capex');
  const [capexShockPct, setCapexShockPct] = useState(15);
  const [horizonYears, setHorizonYears] = useState(5);
  const [leverElasticity, setLeverElasticity] = useState(0.35);
  const [rationale, setRationale] = useState('Conditional corridor infrastructure sensitivity check');
  const [scenario, setScenario] = useState<Phase6VersionedScenario | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await runPhase6PolicySimulation({
        districtId,
        policyLever,
        capexShockPct,
        horizonYears,
        leverElasticity,
        rationale,
      });
      setScenario(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Phase 6 Versioned Policy Simulation Lab"
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
    >
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
          Phase 6 — Reproducible Policy Simulation Lab (SHA-256 Versioned)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Conditional arithmetic exploration using district 5Y CAGR baseline and configurable elasticity (non-causal).
        </p>
      </div>

      <form onSubmit={(e) => void handleSimulate(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <label className="text-xs space-y-1">
          <span className="text-slate-600 dark:text-slate-400">Policy Lever</span>
          <input
            type="text"
            value={policyLever}
            onChange={(e) => setPolicyLever(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
        </label>
        <label className="text-xs space-y-1">
          <span className="text-slate-600 dark:text-slate-400">Capex Shock (%)</span>
          <input
            type="number"
            min={-30}
            max={50}
            value={capexShockPct}
            onChange={(e) => setCapexShockPct(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
        </label>
        <label className="text-xs space-y-1">
          <span className="text-slate-600 dark:text-slate-400">Horizon (Years)</span>
          <input
            type="number"
            min={1}
            max={25}
            value={horizonYears}
            onChange={(e) => setHorizonYears(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
        </label>
        <label className="text-xs space-y-1">
          <span className="text-slate-600 dark:text-slate-400">Elasticity (Illustrative)</span>
          <input
            type="number"
            step="0.05"
            min={0.05}
            max={1.5}
            value={leverElasticity}
            onChange={(e) => setLeverElasticity(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold"
          >
            <Play className="w-3.5 h-3.5" />
            {loading ? 'Running…' : 'Run Simulation'}
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {scenario && (
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              {scenario.scenarioId}
            </span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
              {scenario.scenarioClassification} · {scenario.elasticitySource} ({scenario.leverElasticity}) ·{' '}
              {scenario.isSensitive ? 'HIGH SENSITIVITY' : 'MODERATE'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div>
              <span className="text-slate-500 block">Baseline GDDP</span>
              <span className="font-bold font-mono">₹{scenario.baselineGddpCr.toLocaleString('en-IN')} Cr</span>
            </div>
            <div>
              <span className="text-slate-500 block">Simulated ({scenario.horizonYears}Y)</span>
              <span className="font-bold font-mono text-blue-700 dark:text-blue-400">
                ₹{scenario.projectedGddpCr.toLocaleString('en-IN')} Cr ({scenario.deltaPct >= 0 ? '+' : ''}
                {scenario.deltaPct}%)
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Baseline Growth Source</span>
              <span className="font-mono">
                {scenario.baselineGrowthPct}% ({scenario.baselineGrowthSource})
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">SHA-256 Prefix</span>
              <span className="font-mono">{scenario.scenarioHash.slice(0, 12)}</span>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {scenario.sensitivityNote} {scenario.metadata.limitations[0]}
          </p>
        </div>
      )}
    </section>
  );
};
