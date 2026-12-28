import React from 'react';
import type { QualityDimensionScores, QualityWeights } from '../../gis/gisQualityTypes';

interface GisQualityScorecardProps {
  overallScore: number;
  dimensions: QualityDimensionScores;
  weights: QualityWeights;
  missingEvidence: string[];
}

const DIMENSION_LABELS: Array<{ key: keyof QualityDimensionScores; label: string }> = [
  { key: 'sourceReliability', label: 'Source Reliability' },
  { key: 'geometryValidity', label: 'Geometry Validity' },
  { key: 'attributeCompleteness', label: 'Attribute Completeness' },
  { key: 'administrativeConsistency', label: 'Administrative Consistency' },
  { key: 'geographicCoverage', label: 'Geographic Coverage' },
  { key: 'temporalFreshness', label: 'Temporal Freshness' },
  { key: 'ingestionIntegrity', label: 'Ingestion Integrity' },
];

export const GisQualityScorecard: React.FC<GisQualityScorecardProps> = ({
  overallScore,
  dimensions,
  weights,
  missingEvidence,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Analytical Quality Score (Non-Official)
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {overallScore.toFixed(1)} <span className="text-xs font-normal text-slate-500">/ 100</span>
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {DIMENSION_LABELS.map(({ key, label }) => {
          const score = dimensions[key];
          const weightPct = Math.round(weights[key] * 100);
          return (
            <div key={key} className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-700 dark:text-slate-300">
                  {label} <span className="text-slate-400">({weightPct}%)</span>
                </span>
                <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {score.toFixed(0)}/100
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-slate-700 dark:bg-slate-300"
                  style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {missingEvidence.length > 0 && (
        <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 p-2.5">
          <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
            Missing Evidence
          </p>
          <ul className="mt-1 list-disc list-inside text-[11px] text-amber-800 dark:text-amber-300 space-y-0.5">
            {missingEvidence.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
