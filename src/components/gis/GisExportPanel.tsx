import React, { useState } from 'react';
import { Download } from 'lucide-react';
import type { ComputedDistrictAnalytics } from '../../types/economic';
import type { GisSpatialStatsResponse } from '../../services/gisApi';
import type { GisQualityOverviewReport } from '../../gis/gisQualityTypes';
import {
  buildDistrictGisCsv,
  buildSpatialStatsCsv,
  type ThematicIndicatorMeta,
} from '../../gis/thematicMapping';

interface GisExportPanelProps {
  analytics: ComputedDistrictAnalytics[];
  indicator: ThematicIndicatorMeta;
  selectedYear: string;
  statsData: GisSpatialStatsResponse | null;
  qualityOverview: GisQualityOverviewReport | null;
}

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const GisExportPanel: React.FC<GisExportPanelProps> = ({
  analytics,
  indicator,
  selectedYear,
  statsData,
  qualityOverview,
}) => {
  const [exportNote, setExportNote] = useState<string | null>(null);

  const handleDistrictCsv = () => {
    const csv = buildDistrictGisCsv(analytics, indicator, selectedYear);
    triggerTextDownload(`ap-gis-${indicator.id}-${selectedYear}.csv`, csv, 'text/csv;charset=utf-8;');
    setExportNote(`Exported ${analytics.length} district rows (${indicator.id}, ${selectedYear}).`);
  };

  const handleStatsCsv = () => {
    if (!statsData) return;
    const csv = buildSpatialStatsCsv(statsData);
    triggerTextDownload(`ap-gis-spatial-stats-${statsData.indicator}.csv`, csv, 'text/csv;charset=utf-8;');
    setExportNote(`Exported LISA & Getis-Ord Gi* results for ${statsData.indicator}.`);
  };

  const handleQualityJson = () => {
    if (!qualityOverview) return;
    const safeSummary = {
      assessedAtUtc: qualityOverview.assessedAtUtc,
      isAnalyticalAssessment: qualityOverview.isAnalyticalAssessment,
      isOfficialGovernmentCertification: qualityOverview.isOfficialGovernmentCertification,
      disclaimer: qualityOverview.disclaimer,
      overallScore: qualityOverview.overallScore,
      stateCounts: qualityOverview.stateCounts,
      layers: qualityOverview.layers.map((l) => ({
        layerId: l.layerId,
        layerName: l.layerName,
        overallScore: l.overallScore,
        certificationState: l.certificationState,
        provenanceClassification: l.provenanceClassification,
        missingEvidence: l.missingEvidence,
      })),
    };
    triggerTextDownload(
      'ap-gis-provenance-quality-summary.json',
      JSON.stringify(safeSummary, null, 2),
      'application/json;charset=utf-8;'
    );
    setExportNote('Exported GIS provenance & quality summary JSON.');
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          GIS Exports &amp; Provenance Reports
        </span>
        <span className="text-[10px] text-slate-500 dark:text-slate-400">
          CSV formula-injection sanitized
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleDistrictCsv}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
        >
          <Download className="w-3.5 h-3.5" />
          District Indicator CSV
        </button>

        <button
          type="button"
          disabled={!statsData}
          onClick={handleStatsCsv}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" />
          LISA / Gi* CSV
        </button>

        <button
          type="button"
          disabled={!qualityOverview}
          onClick={handleQualityJson}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" />
          Quality &amp; Provenance JSON
        </button>
      </div>

      {exportNote && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">{exportNote}</p>
      )}
    </div>
  );
};
