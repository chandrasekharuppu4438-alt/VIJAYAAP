import React, { useCallback, useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchPhase6Forecast } from '../../services/phase6Api';
import type { Phase6ForecastEvaluation } from '../../phase6/phase6Types';

interface Phase6ForecastPanelProps {
  districtId: string;
}

export const Phase6ForecastPanel: React.FC<Phase6ForecastPanelProps> = ({ districtId }) => {
  const [data, setData] = useState<Phase6ForecastEvaluation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPhase6Forecast(districtId);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load forecast evaluation.');
    } finally {
      setLoading(false);
    }
  }, [districtId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section
      aria-label="Phase 6 Rolling-Origin Forecast and Empirical Coverage"
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            Phase 6 — Rolling-Origin Holdout Forecast & Empirical Interval Coverage
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Leakage-free expanding-window evaluation against Naive baseline with genuine training-residual bounds.
          </p>
        </div>
        {data && (
          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {data.districtName} · {data.foldsCount} folds · {data.calibrationSampleCount} cal · {data.holdoutCount} holdout
          </span>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="underline font-semibold">
            Retry
          </button>
        </div>
      )}

      {loading && !data ? (
        <p className="text-xs text-slate-500">Running rolling-origin evaluation…</p>
      ) : (
        data && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Empirical Coverage ({data.confidenceLevelPct}% PI)</p>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-slate-50">
                  {data.coverageStatus === 'computed' && data.empiricalCoveragePct !== null
                    ? `${data.empiricalCoveragePct}%`
                    : 'Unavailable'}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Ridge MAE / RMSE</p>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-slate-50">
                  {data.ridgeMae ?? 'N/A'} / {data.ridgeRmse ?? 'N/A'}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Naive RMSE</p>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-slate-50">
                  {data.naiveRmse ?? 'N/A'}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">MASE vs Naive</p>
                <p className="text-base font-bold font-mono text-blue-700 dark:text-blue-400">
                  {data.maseVsNaive ?? 'N/A'}
                </p>
              </div>
              <div className="p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                <p className="text-[11px] text-slate-500">Mean PI Width</p>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-slate-50">
                  {data.meanIntervalWidth !== null ? `₹${data.meanIntervalWidth} Cr` : 'N/A'}
                </p>
              </div>
            </div>

            {data.holdoutSeries.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.holdoutSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="actual" name="Actual GDDP" stroke="#0f172a" strokeWidth={2} />
                    <Line type="monotone" dataKey="predicted" name="Predicted (Ridge)" stroke="#1d4ed8" strokeWidth={2} />
                    <Line type="monotone" dataKey="upper" name="Upper Bound" stroke="#94a3b8" strokeDasharray="4 4" />
                    <Line type="monotone" dataKey="lower" name="Lower Bound" stroke="#94a3b8" strokeDasharray="4 4" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-amber-700 dark:text-amber-400">{data.unavailableReason}</p>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Methodology: {data.methodology} ({data.intervalCalibrationMethod}). {data.confidenceGuaranteeNote}{' '}
              {data.metadata.limitations[0]}
            </p>
          </>
        )
      )}
    </section>
  );
};
