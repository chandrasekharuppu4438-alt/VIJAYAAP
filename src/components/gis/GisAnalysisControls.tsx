import React from 'react';
import { RefreshCw, Table2, Map as MapIcon } from 'lucide-react';

interface GisAnalysisControlsProps {
  tabularView: boolean;
  onToggleTabular: () => void;
  onRunSpatialStats: () => void;
  statsLoading: boolean;
}

export const GisAnalysisControls: React.FC<GisAnalysisControlsProps> = ({
  tabularView,
  onToggleTabular,
  onRunSpatialStats,
  statsLoading,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onToggleTabular}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
      >
        {tabularView ? <MapIcon className="w-3.5 h-3.5" /> : <Table2 className="w-3.5 h-3.5" />}
        {tabularView ? 'Map View' : 'Accessible Table'}
      </button>

      <button
        type="button"
        onClick={onRunSpatialStats}
        disabled={statsLoading}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
        {statsLoading ? 'Computing LISA/Gi*...' : 'Sync LISA & Gi*'}
      </button>
    </div>
  );
};
