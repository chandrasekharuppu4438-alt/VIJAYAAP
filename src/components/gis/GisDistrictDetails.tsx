import React from 'react';
import type { ComputedDistrictAnalytics } from '../../types/economic';
import type { GisSpatialStatsResponse } from '../../services/gisApi';
import type { GisQualityOverviewReport } from '../../gis/gisQualityTypes';
import type { AccessibilityAnalysisReport } from '../../gis/accessibilityTypes';
import { formatInr, formatInrCrore } from '../../utils/analytics';
import { GisProvenanceBadge } from './GisProvenanceBadge';

interface GisDistrictDetailsProps {
  selected: ComputedDistrictAnalytics;
  selectedYear: string;
  statsData: GisSpatialStatsResponse | null;
  accReport: AccessibilityAnalysisReport | null;
  qualityOverview: GisQualityOverviewReport | null;
}

export const GisDistrictDetails: React.FC<GisDistrictDetailsProps> = ({
  selected,
  selectedYear,
  statsData,
  accReport,
  qualityOverview,
}) => {
  const lisaObs = statsData?.lisa?.units?.find((o) => o.id === selected.district.id);
  const giObs = statsData?.giStar?.units?.find((o) => o.id === selected.district.id);
  const accDistrict = accReport?.districts?.find((d) => d.districtId === selected.district.id);
  const nearestCategory = accDistrict?.categoryMetrics
    ?.filter((m) => m.available && m.distanceKm !== null)
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))[0];
  const distLayerQuality = qualityOverview?.layers.find(
    (l) => l.layerId === 'layer-admin-districts-26'
  );

  const histEntry =
    selectedYear !== '2024-25'
      ? selected.district.history?.find((h) => h.year === Number(selectedYear.slice(0, 4)))
      : null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Selected District · {selected.district.region} · {selected.district.corridorTag}
          </p>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
            {selected.district.name}
          </h3>
        </div>
        <GisProvenanceBadge
          classification="ILLUSTRATIVE"
          referenceYear={selectedYear}
          methodLabel={
            distLayerQuality
              ? `Quality: ${distLayerQuality.overallScore.toFixed(1)}/100`
              : '26-District Baseline'
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
          <p className="text-[10px] text-slate-500">DEI Score</p>
          <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {selected.deiScore.toFixed(1)} / 100
          </p>
        </div>
        <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
          <p className="text-[10px] text-slate-500">GDDP ({selectedYear})</p>
          <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {formatInrCrore(histEntry ? histEntry.gddpCurrentCr : selected.district.gddpCurrentCr)}
          </p>
        </div>
        <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
          <p className="text-[10px] text-slate-500">Per Capita Income</p>
          <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {formatInr(selected.district.perCapitaIncomeRs)}
          </p>
        </div>
        <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
          <p className="text-[10px] text-slate-500">Composite Risk</p>
          <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {selected.compositeRiskScore.toFixed(1)} / 100
          </p>
        </div>
      </div>

      {(lisaObs || giObs) && (
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1">
          <p className="font-semibold text-slate-700 dark:text-slate-300">
            Spatial Statistics ({statsData?.indicator.toUpperCase()})
          </p>
          {lisaObs && (
            <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
              LISA: {lisaObs.clusterType} (I={lisaObs.localI.toFixed(3)}, FDR p={lisaObs.bhAdjustedPValue.toFixed(3)})
            </p>
          )}
          {giObs && (
            <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
              Gi*: {giObs.hotspotType} (z={giObs.giStarZScore.toFixed(2)})
            </p>
          )}
        </div>
      )}

      {accDistrict && (
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1">
          <p className="font-semibold text-slate-700 dark:text-slate-300">
            Infrastructure Proximity (Provisional Straight-Line)
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
            Index: {accDistrict.accessibilityIndex !== null ? `${accDistrict.accessibilityIndex.toFixed(1)}/100` : 'Unavailable'} · Nearest:{' '}
            {nearestCategory?.nearestFacilityName ?? 'N/A'} (
            {nearestCategory?.distanceKm !== null && nearestCategory?.distanceKm !== undefined
              ? `${nearestCategory.distanceKm.toFixed(1)} km`
              : '—'})
          </p>
        </div>
      )}

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
        <p className="font-semibold text-slate-700 dark:text-slate-300">
          Mandal Drill-Down &amp; Data Gaps
        </p>
        <p>
          Mandal-level polygons (679 statutory mandals) are currently <strong>MISSING</strong>; no
          synthetic mandal geometry is rendered. Baseline reports {selected.district.mandals} mandals
          for {selected.district.name} (680 statewide vs 679 official Gazette benchmark).
        </p>
      </div>
    </div>
  );
};
