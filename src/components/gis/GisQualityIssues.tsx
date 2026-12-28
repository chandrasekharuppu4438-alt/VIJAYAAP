import React from 'react';
import type { QualityIssue } from '../../gis/gisQualityTypes';

interface GisQualityIssuesProps {
  issues: QualityIssue[];
  mandalDiscrepancyNote?: string;
}

export const GisQualityIssues: React.FC<GisQualityIssuesProps> = ({
  issues,
  mandalDiscrepancyNote,
}) => {
  return (
    <div className="space-y-2">
      {mandalDiscrepancyNote && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="font-semibold">Administrative Benchmark:</span> {mandalDiscrepancyNote}
        </div>
      )}
      {issues.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No structural or attribute issues reported for this layer.
        </p>
      ) : (
        <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {issues.map((issue, idx) => (
            <li
              key={`${issue.code}-${idx}`}
              className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 text-[11px] flex items-start gap-2"
            >
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase shrink-0 ${
                  issue.severity === 'error'
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : issue.severity === 'warning'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {issue.severity}
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                  {issue.category} · {issue.code}
                </p>
                <p className="text-slate-700 dark:text-slate-200">{issue.message}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
