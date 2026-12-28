import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react';
import { fetchPhase6CommandCenter, fetchPhase6Scorecard } from '../../services/phase6Api';
import type {
  Phase6CommandCenterSummary,
  Phase6EvaluationScorecard,
} from '../../phase6/phase6Types';

export const Phase6CommandScorecardPanel: React.FC = () => {
  const [commandCenter, setCommandCenter] = useState<Phase6CommandCenterSummary | null>(null);
  const [scorecard, setScorecard] = useState<Phase6EvaluationScorecard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cc, sc] = await Promise.all([
        fetchPhase6CommandCenter(),
        fetchPhase6Scorecard(),
      ]);
      setCommandCenter(cc);
      setScorecard(sc);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Phase 6 intelligence.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section
      aria-label="Phase 6 Command Center and Enterprise Evaluation Scorecard"
      className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            Phase 6 — Economic Intelligence Command Center & Enterprise Scorecard
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live governed domain coverage, risk signals, and dynamically probed verification checks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="underline font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !commandCenter ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Loading Phase 6 telemetry…</p>
      ) : (
        commandCenter &&
        scorecard && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Governed Domains ({commandCenter.districtsCovered} Districts · {commandCenter.sourceCount} Sources)
              </h4>
              <div className="space-y-2">
                {commandCenter.availableDomains.map((d) => (
                  <div
                    key={d.domain}
                    className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {d.domain}
                      </span>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                        {d.metadata.valueNature} · {d.coverageStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                      Steward: {d.steward} · Period: {d.metadata.observationPeriod}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {d.metadata.limitations[0]}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Dynamic Evaluation Scorecard & Risk Signals
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500">Source Coverage</p>
                  <p className="text-sm font-bold font-mono text-slate-900 dark:text-slate-50">
                    {scorecard.checks.sourceCoveragePct}%
                  </p>
                </div>
                <div className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500">Registry Models</p>
                  <p className="text-sm font-bold font-mono text-slate-900 dark:text-slate-50">
                    {scorecard.checks.modelRegistryCount} ({scorecard.checks.experimentalModelsCount} exp.)
                  </p>
                </div>
                <div className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500">Forecast Eval</p>
                  <p className="text-sm font-bold font-mono text-emerald-700 dark:text-emerald-400">
                    {scorecard.checks.forecastEvaluationStatus} ({scorecard.checks.forecastHoldoutCount} folds)
                  </p>
                </div>
                <div className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500">Scenario Hash</p>
                  <p className="text-xs font-bold font-mono text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {scorecard.checks.scenarioReproducibilityStatus}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500">Gemini API</p>
                  <p className="text-xs font-bold font-mono text-slate-700 dark:text-slate-300">
                    {scorecard.checks.geminiIntegrationStatus}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500">Staging OAuth</p>
                  <p className="text-xs font-bold font-mono text-rose-700 dark:text-rose-400 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {scorecard.checks.liveStagingOAuthStatus}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                  Top Composite Risk Signals ({commandCenter.riskAlerts.length})
                </p>
                {commandCenter.riskAlerts.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No districts exceed composite risk threshold.</p>
                ) : (
                  <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {commandCenter.riskAlerts.slice(0, 4).map((r) => (
                      <li key={r.id}>
                        <span className="font-mono uppercase text-[10px] text-amber-700 dark:text-amber-400">
                          [{r.severity}]
                        </span>{' '}
                        {r.summary}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )
      )}
    </section>
  );
};
