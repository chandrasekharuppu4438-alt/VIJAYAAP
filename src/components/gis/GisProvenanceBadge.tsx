import React from 'react';
import type { IndicatorClassification } from '../../types/economic';

interface GisProvenanceBadgeProps {
  classification: IndicatorClassification | string;
  referenceYear?: string;
  methodLabel?: string;
}

const BADGE_STYLES: Record<string, string> = {
  OFFICIAL_VERIFIED:
    'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  OFFICIAL_PENDING_VALIDATION:
    'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  DERIVED_FROM_OFFICIAL:
    'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
  ESTIMATED:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  ILLUSTRATIVE:
    'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  MISSING:
    'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
};

export const GisProvenanceBadge: React.FC<GisProvenanceBadgeProps> = ({
  classification,
  referenceYear,
  methodLabel,
}) => {
  const style =
    BADGE_STYLES[classification] ??
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 text-[10px]">
      <span className={`px-2 py-0.5 rounded-full border font-semibold ${style}`}>
        {classification}
      </span>
      {referenceYear && (
        <span className="text-slate-500 dark:text-slate-400">Ref: {referenceYear}</span>
      )}
      {methodLabel && (
        <span className="text-slate-500 dark:text-slate-400">· {methodLabel}</span>
      )}
    </div>
  );
};
