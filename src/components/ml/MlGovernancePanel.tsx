import React, { useMemo, useState } from 'react';
import type { ComputedDistrictAnalytics } from '../../types/economic';
import type { IsolationForestResult } from '../../ml/anomalyGnnForecast';
import { canPromoteModelToProduction, MODEL_REGISTRY } from '../../ml/modelRegistry';
import {
  buildStructuredAnomalyAlerts,
  runRollingOriginForecastEvaluation,
} from '../../ml/rollingForecast';

interface MlGovernancePanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  isolationForest: IsolationForestResult;
}

export const MlGovernancePanel: React.FC<MlGovernancePanelProps> = ({
  analytics,
  selectedDistrictId,
  isolationForest,
}) => {
  const [forecastTarget, setForecastTarget] = useState<'gddpCurrentCr' | 'pciRs'>('gddpCurrentCr');

  const forecastReport = useMemo(
    () => runRollingOriginForecastEvaluation(analytics, selectedDistrictId, forecastTarget),
    [analytics, selectedDistrictId, forecastTarget]
  );

  const alerts = useMemo(
    () => buildStructuredAnomalyAlerts(isolationForest),
    [isolationForest]
  );

  return (
    <div className="space-y-5">
      {/* Rolling-Origin Forecast vs Naive Baseline */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Chronological Rolling-Origin Forecast Benchmark — {forecastReport.districtName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {forecastReport.limitation}
            </p>
          </div>
          <select
            aria-label="Select forecast target"
            value={forecastTarget}
            onChange={(e) => setForecastTarget(e.target.value as 'gddpCurrentCr' | 'pciRs')}
            className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="gddpCurrentCr">GDDP (INR Crore)</option>
            <option value="pciRs">Per Capita Income (INR)</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-1.5 pr-3">Model</th>
                <th className="py-1.5 pr-3 text-right">Folds</th>
                <th className="py-1.5 pr-3 text-right">MAE</th>
                <th className="py-1.5 pr-3 text-right">RMSE</th>
                <th className="py-1.5 pr-3 text-right">sMAPE</th>
                <th className="py-1.5 pr-3 text-right">Bias</th>
                <th className="py-1.5 text-right">95% Cov.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {forecastReport.models.map((m) => (
                <tr key={m.modelName}>
                  <td className="py-1.5 pr-3 font-sans font-medium text-slate-900 dark:text-slate-100">
                    {m.modelName}
                  </td>
                  <td className="py-1.5 pr-3 text-right">{m.foldsEvaluated}</td>
                  <td className="py-1.5 pr-3 text-right">{m.mae.toLocaleString('en-IN')}</td>
                  <td className="py-1.5 pr-3 text-right">{m.rmse.toLocaleString('en-IN')}</td>
                  <td className="py-1.5 pr-3 text-right">{m.smapePct}%</td>
                  <td className="py-1.5 pr-3 text-right">{m.forecastBias.toLocaleString('en-IN')}</td>
                  <td className="py-1.5 text-right">{m.intervalCoveragePct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
          Next-Year ({forecastReport.nextYearForecast.targetYear}) Experimental Ridge Forecast:{' '}
          {forecastReport.nextYearForecast.ridge.toLocaleString('en-IN')} {forecastReport.unit} (95% CI:{' '}
          {forecastReport.nextYearForecast.lower95Ridge.toLocaleString('en-IN')} –{' '}
          {forecastReport.nextYearForecast.upper95Ridge.toLocaleString('en-IN')})
        </p>
      </div>

      {/* Model Registry & Structured Anomaly Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            ML Model Registry ({MODEL_REGISTRY.length} Models Tracked)
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {MODEL_REGISTRY.map((entry) => {
              const promo = canPromoteModelToProduction(entry);
              return (
                <div
                  key={entry.modelId}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-[11px] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {entry.modelName} <span className="font-mono text-slate-400">v{entry.version}</span>
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono uppercase bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      {entry.status} · {entry.dataProvenance}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    {entry.validationMethod} · {entry.limitations}
                  </p>
                  {!promo.eligible && (
                    <p className="text-[10px] text-rose-700 dark:text-rose-300">
                      Prod Gate: {promo.reasons[0]}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Structured Anomaly Alerts ({alerts.length})
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {alerts.length === 0 ? (
              <p className="text-xs text-slate-500">No structural outliers above threshold.</p>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.districtId}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-[11px] space-y-0.5"
                >
                  <div className="flex justify-between font-semibold text-slate-900 dark:text-slate-100">
                    <span>{a.districtName}</span>
                    <span className="font-mono">s={a.anomalyScore}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{a.whatChanged}</p>
                  <p className="text-[10px] text-slate-500">
                    {a.detectionThreshold} · {a.provenance} · {a.limitations}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
