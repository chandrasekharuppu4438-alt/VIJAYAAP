import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type { ComputedDistrictAnalytics } from '../../types/economic';
import {
  build2047BaselineRegistry,
  DIGITAL_TWIN_SCENARIOS,
  run2047ScenarioMonteCarlo,
  runDeterministic2047Scenario,
  TARGET_2047_REGISTRY,
  type DigitalTwinScenarioId,
} from '../../data/unified/digitalTwin2047';
import { formatInr, formatInrCrore } from '../../utils/analytics';

interface DigitalTwinGovernancePanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
}

export const DigitalTwinGovernancePanel: React.FC<DigitalTwinGovernancePanelProps> = ({
  analytics,
  selectedDistrictId,
}) => {
  const [scenarioId, setScenarioId] = useState<DigitalTwinScenarioId>('accelerated_development');

  const baselineVars = useMemo(
    () => build2047BaselineRegistry(analytics, selectedDistrictId),
    [analytics, selectedDistrictId]
  );

  const scenario = DIGITAL_TWIN_SCENARIOS[scenarioId];
  const runResult = useMemo(
    () => runDeterministic2047Scenario(analytics, selectedDistrictId, scenario),
    [analytics, selectedDistrictId, scenario]
  );

  const mcResult = useMemo(
    () =>
      run2047ScenarioMonteCarlo(analytics, selectedDistrictId, scenario, {
        seed: 2047,
        iterations: 150,
      }),
    [analytics, selectedDistrictId, scenario]
  );

  const handleExportScenarioReport = () => {
    const report = {
      generatedAtUtc: new Date().toISOString(),
      disclaimer: runResult.disclaimer,
      uncertaintyDisclaimer: mcResult.uncertaintyDisclaimer,
      baselineVariables: baselineVars,
      targets2047: TARGET_2047_REGISTRY,
      deterministicRun: runResult,
      monteCarloUncertainty: mcResult,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-2047-twin-${runResult.districtId}-${scenario.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            2047 Digital Twin Scenario Governance, Targets &amp; Monte Carlo Bands
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{runResult.disclaimer}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select 2047 pathway scenario"
            value={scenarioId}
            onChange={(e) => setScenarioId(e.target.value as DigitalTwinScenarioId)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
          >
            {Object.values(DIGITAL_TWIN_SCENARIOS).map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportScenarioReport}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <Download className="w-3.5 h-3.5" />
            Export Scenario JSON
          </button>
        </div>
      </div>

      {/* Deterministic 2047 + Monte Carlo P10/P50/P90 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <p className="text-[10px] text-slate-500">2047 GDDP ({scenario.label})</p>
          <p className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatInrCrore(runResult.gddp2047Cr)}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            Reconciled Sector Sum: {formatInrCrore(runResult.sectoral2047.reconciledTotalCr)}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <p className="text-[10px] text-slate-500">Monte Carlo P10 / P50 / P90</p>
          <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatInrCrore(mcResult.p10Gddp2047Cr)} / {formatInrCrore(mcResult.p50Gddp2047Cr)} /{' '}
            {formatInrCrore(mcResult.p90Gddp2047Cr)}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            Seed {mcResult.seed} · {mcResult.iterations} trials
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <p className="text-[10px] text-slate-500">2047 PCI (Median P50)</p>
          <p className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatInr(mcResult.p50Pci2047Rs)}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            Capex Ceiling ({scenario.fiscalCapexConstraintPct}%):{' '}
            {formatInrCrore(runResult.impliedCapexCeiling2047Cr)}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <p className="text-[10px] text-slate-500">Top Sensitivity Driver</p>
          <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {mcResult.sensitivityRanking[0]?.parameter}
          </p>
          <p className="text-[10px] font-mono text-slate-500 mt-0.5">
            Swing: {formatInrCrore(mcResult.sensitivityRanking[0]?.swingGddp2047Cr ?? 0)}
          </p>
        </div>
      </div>

      {/* Baseline Provenance & Target Classification */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-[11px]">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            Baseline Provenance Registry
          </p>
          {baselineVars.map((b) => (
            <div key={b.indicatorId} className="flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">{b.label}</span>
              <span className="font-mono text-[10px] text-slate-500">
                {b.baselineValue === null ? 'MISSING' : `${b.baselineValue} ${b.unit}`} ·{' '}
                {b.provenance}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            2047 Target Classification Registry
          </p>
          {TARGET_2047_REGISTRY.map((t) => (
            <div key={t.targetId} className="space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800 dark:text-slate-200">{t.label}</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[9px] uppercase">
                  {t.classification}
                </span>
              </div>
              <p className="text-[10px] text-slate-500">{t.targetValueFormatted}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
