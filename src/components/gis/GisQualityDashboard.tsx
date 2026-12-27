import React, { useEffect, useState } from 'react';
import type {
  GisQualityHistoryEntry,
  GisQualityOverviewReport,
} from '../../gis/gisQualityTypes';
import { fetchGisQualityHistory, fetchGisQualityOverview } from '../../services/gisApi';
import { GisCertificationStatus } from './GisCertificationStatus';
import { GisQualityIssues } from './GisQualityIssues';
import { GisQualityScorecard } from './GisQualityScorecard';

export const GisQualityDashboard: React.FC = () => {
  const [overview, setOverview] = useState<GisQualityOverviewReport | null>(null);
  const [history, setHistory] = useState<GisQualityHistoryEntry[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    Promise.all([
      fetchGisQualityOverview(controller.signal),
      fetchGisQualityHistory(controller.signal),
    ])
      .then(([ovRes, histRes]) => {
        setOverview(ovRes.overview);
        setHistory(histRes.history);
        if (ovRes.overview.layers.length > 0) {
          setSelectedLayerId(ovRes.overview.layers[0].layerId);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load GIS quality overview.');
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, []);

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 text-xs text-slate-500">
        Evaluating GIS layer quality and provenance...
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 rounded-xl p-5 text-xs text-rose-700 dark:text-rose-300">
        {error || 'GIS quality overview unavailable.'}
      </div>
    );
  }

  const selectedLayer =
    overview.layers.find((l) => l.layerId === selectedLayerId) ?? overview.layers[0];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            GIS Quality Assurance & Certification Readiness
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{overview.disclaimer}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Mean Portfolio Quality ({overview.totalLayers} layers)
          </p>
          <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {overview.overallScore.toFixed(1)} / 100
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="px-2 py-0.5 rounded bg-emerald-100/70 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          Officially Verified: {overview.stateCounts.OFFICIALLY_VERIFIED}
        </span>
        <span className="px-2 py-0.5 rounded bg-amber-100/70 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          Passed w/ Warnings: {overview.stateCounts.QUALITY_PASSED_WITH_WARNINGS}
        </span>
        <span className="px-2 py-0.5 rounded bg-rose-100/70 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
          Failed / Missing: {overview.stateCounts.QUALITY_FAILED}
        </span>
      </div>

      {selectedLayer && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="lg:col-span-5 space-y-3">
            <div>
              <label
                htmlFor="gis-quality-layer-select"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1"
              >
                Inspect Layer Assessment
              </label>
              <select
                id="gis-quality-layer-select"
                value={selectedLayer.layerId}
                onChange={(e) => setSelectedLayerId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
              >
                {overview.layers.map((l) => (
                  <option key={l.layerId} value={l.layerId}>
                    {l.layerName} ({l.overallScore.toFixed(1)}/100)
                  </option>
                ))}
              </select>
            </div>
            <GisCertificationStatus
              state={selectedLayer.certificationState}
              eligibleForOfficial={selectedLayer.certificationEligibleForOfficial}
            />
            <GisQualityScorecard
              overallScore={selectedLayer.overallScore}
              dimensions={selectedLayer.dimensionScores}
              weights={selectedLayer.appliedWeights}
              missingEvidence={selectedLayer.missingEvidence}
            />
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Diagnostic Issues & Benchmark Checks ({selectedLayer.issues.length})
            </h4>
            <GisQualityIssues
              issues={selectedLayer.issues}
              mandalDiscrepancyNote={selectedLayer.administrativeReport.mandalDiscrepancyNote}
            />
            {history.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Recent Assessment History ({history.length})
                </p>
                <div className="space-y-1">
                  {history.slice(0, 3).map((h) => (
                    <div
                      key={h.assessmentId}
                      className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono"
                    >
                      <span>{h.assessmentId}</span>
                      <span>{h.overallScore.toFixed(1)}/100 · {h.triggeredBy}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
