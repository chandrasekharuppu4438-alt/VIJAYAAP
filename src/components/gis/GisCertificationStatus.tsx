import React from 'react';
import type { GisCertificationState } from '../../gis/gisQualityTypes';

interface GisCertificationStatusProps {
  state: GisCertificationState;
  eligibleForOfficial: boolean;
}

const STATE_STYLES: Record<GisCertificationState, { label: string; badgeClass: string }> = {
  OFFICIALLY_VERIFIED: {
    label: 'OFFICIALLY VERIFIED',
    badgeClass:
      'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  OFFICIAL_VERIFICATION_PENDING: {
    label: 'OFFICIAL VERIFICATION PENDING',
    badgeClass:
      'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
  QUALITY_PASSED: {
    label: 'ANALYTICAL QUALITY PASSED',
    badgeClass:
      'bg-teal-100 text-teal-800 border-teal-300 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
  },
  QUALITY_PASSED_WITH_WARNINGS: {
    label: 'PASSED WITH WARNINGS',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  QUALITY_FAILED: {
    label: 'QUALITY FAILED / MISSING',
    badgeClass:
      'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  ASSESSMENT_IN_PROGRESS: {
    label: 'ASSESSMENT IN PROGRESS',
    badgeClass:
      'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  NOT_ASSESSED: {
    label: 'NOT ASSESSED',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  },
};

export const GisCertificationStatus: React.FC<GisCertificationStatusProps> = ({
  state,
  eligibleForOfficial,
}) => {
  const style = STATE_STYLES[state];
  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-semibold tracking-wide ${style.badgeClass}`}
      >
        {style.label}
      </span>
      <span className="text-[11px] text-slate-500 dark:text-slate-400">
        {eligibleForOfficial
          ? 'Meets official source, geometry, and administrative checks'
          : 'Internal analytical assessment only (not government certification)'}
      </span>
    </div>
  );
};
