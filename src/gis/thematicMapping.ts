import type { ComputedDistrictAnalytics, IndicatorClassification } from '../types/economic';
import type { GisSpatialStatsResponse } from '../services/gisApi';
import type { GisQualityOverviewReport } from './gisQualityTypes';

export type ThematicIndicatorId =
  | 'dei'
  | 'gddp'
  | 'nddp'
  | 'pci'
  | 'agriculture'
  | 'livestock'
  | 'accessibility'
  | 'investment'
  | 'risk';

export type ThematicMapMode =
  | 'choropleth'
  | 'graduated-symbols'
  | 'lisa-clusters'
  | 'getis-ord-hotspots'
  | 'accessibility'
  | 'data-quality';

export interface ThematicIndicatorMeta {
  id: ThematicIndicatorId;
  label: string;
  unit: string;
  classificationMethod: string;
  source: string;
  provenance: IndicatorClassification;
  lastUpdatedDate: string;
  availableAt26DistrictLevel: boolean;
  missingDataExplanation: string;
  supportsHistoricalSeries: boolean;
  extractor: (a: ComputedDistrictAnalytics, year?: string) => number | null;
  format: (v: number) => string;
}

export interface LegendStop {
  label: string;
  color: string;
}

/** Color-blind accessible sequential palette (Viridis/Cividis-inspired blue-teal-gold) */
export const COLORBLIND_SEQUENTIAL_STOPS = [
  '#edf8fb',
  '#b2e2e2',
  '#66c2a4',
  '#2ca25f',
  '#006d2c',
];

/** Color-blind accessible risk sequential palette (light cream -> amber -> vermilion) */
export const COLORBLIND_RISK_STOPS = [
  '#fef0d9',
  '#fdcc8a',
  '#fc8d59',
  '#e34a33',
  '#b30000',
];

/** Okabe-Ito color-blind safe LISA cluster colors */
export const LISA_CLUSTER_COLORS: Record<string, string> = {
  HH: '#d55e00', // Vermilion (High-High)
  LL: '#0072b2', // Blue (Low-Low)
  HL: '#e69f00', // Orange (High-Low)
  LH: '#56b4e9', // Sky Blue (Low-High)
  NS: '#cbd5e1', // Not Significant
};

/** Okabe-Ito color-blind safe Getis-Ord Gi* colors */
export const GI_STAR_COLORS: Record<string, string> = {
  Hotspot: '#d55e00',
  Coldspot: '#0072b2',
  NS: '#cbd5e1',
};

export const AVAILABLE_TEMPORAL_YEARS = [
  '2024-25',
  '2023-24',
  '2022-23',
  '2021-22',
  '2020-21',
  '2019-20',
] as const;

export const THEMATIC_INDICATORS: Record<ThematicIndicatorId, ThematicIndicatorMeta> = {
  dei: {
    id: 'dei',
    label: 'District Economic Index (DEI)',
    unit: 'Score (0–100)',
    classificationMethod: 'Equal-Interval Quintiles (Composite)',
    source: 'Derived Analytical Baseline (src/utils/analytics.ts)',
    provenance: 'ILLUSTRATIVE',
    lastUpdatedDate: '2025-03-31',
    availableAt26DistrictLevel: true,
    missingDataExplanation: 'No missing 26-district values; derived from illustrative baseline.',
    supportsHistoricalSeries: false,
    extractor: (a) => a.deiScore,
    format: (v) => `${v.toFixed(1)} / 100`,
  },
  gddp: {
    id: 'gddp',
    label: 'Gross District Domestic Product (GDDP)',
    unit: 'INR Crore (Current Prices)',
    classificationMethod: 'Equal-Interval Quintiles',
    source: 'AP Socio-Economic Survey Baseline (DS-001)',
    provenance: 'ILLUSTRATIVE',
    lastUpdatedDate: '2025-03-31',
    availableAt26DistrictLevel: true,
    missingDataExplanation: '2019–20 to 2023–24 values are back-casted illustrative series.',
    supportsHistoricalSeries: true,
    extractor: (a, year) => {
      if (!year || year === '2024-25') return a.district.gddpCurrentCr;
      const targetYear = Number(year.slice(0, 4));
      const hit = a.district.history?.find((h) => h.year === targetYear);
      return hit ? hit.gddpCurrentCr : null;
    },
    format: (v) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr`,
  },
  nddp: {
    id: 'nddp',
    label: 'Net District Domestic Product (NDDP)',
    unit: 'INR Crore (Current Prices)',
    classificationMethod: 'Equal-Interval Quintiles',
    source: 'AP Socio-Economic Survey Baseline (DS-001)',
    provenance: 'ILLUSTRATIVE',
    lastUpdatedDate: '2025-03-31',
    availableAt26DistrictLevel: true,
    missingDataExplanation: 'Uniform NDDP/GDDP ratio (~0.90) disclosed in Phase 2 audit.',
    supportsHistoricalSeries: false,
    extractor: (a) => a.district.nddpCurrentCr,
    format: (v) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr`,
  },
  pci: {
    id: 'pci',
    label: 'Per Capita Income (PCI)',
    unit: 'INR / Person / Year',
    classificationMethod: 'Equal-Interval Quintiles',
    source: 'AP DES Baseline (25/26 PCI vs Population Reconciliation Pending)',
    provenance: 'ILLUSTRATIVE',
    lastUpdatedDate: '2025-03-31',
    availableAt26DistrictLevel: true,
    missingDataExplanation: '2011 Census population scale diverges from 2024–25 NDDP.',
    supportsHistoricalSeries: false,
    extractor: (a) => a.district.perCapitaIncomeRs,
    format: (v) => `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
  },
  agriculture: {
    id: 'agriculture',
    label: 'Agriculture GVA Share',
    unit: '% of District GVA',
    classificationMethod: 'Equal-Interval Quintiles',
    source: 'AP Socio-Economic Survey Baseline (DS-001)',
    provenance: 'ILLUSTRATIVE',
    lastUpdatedDate: '2025-03-31',
    availableAt26DistrictLevel: true,
    missingDataExplanation: 'Calibrated sector share; crop-level mandal data pending.',
    supportsHistoricalSeries: false,
    extractor: (a) => a.district.agricultureSharePct,
    format: (v) => `${v.toFixed(1)}%`,
  },
  livestock: {
    id: 'livestock',
    label: 'Livestock Census (26-District Disaggregated)',
    unit: 'Headcount (2019 Census)',
    classificationMethod: 'Unavailable at 26-District Level',
    source: 'DAHD 20th Livestock Census (13 Predecessor Districts Only)',
    provenance: 'MISSING',
    lastUpdatedDate: '2019-10-16',
    availableAt26DistrictLevel: false,
    missingDataExplanation:
      'Official 2019 Livestock Census is published for the 13 pre-2022 districts only. Values are NOT artificially disaggregated to 26 districts.',
    supportsHistoricalSeries: false,
    extractor: () => null,
    format: () => 'Unavailable (13-District Only)',
  },
  accessibility: {
    id: 'accessibility',
    label: 'Infrastructure Accessibility Index',
    unit: 'Score (0–100)',
    classificationMethod: 'Straight-Line Haversine Proximity',
    source: 'Derived from AP_DISTRICTS & AP_HUB_LATLNG',
    provenance: 'ESTIMATED',
    lastUpdatedDate: '2026-12-27',
    availableAt26DistrictLevel: true,
    missingDataExplanation: 'Straight-line approximation; road/rail network graph is MISSING.',
    supportsHistoricalSeries: false,
    extractor: (a) => a.accessibilityScore,
    format: (v) => `${v.toFixed(1)} / 100`,
  },
  investment: {
    id: 'investment',
    label: 'Industrial Investment Attractiveness',
    unit: 'Industry GVA Share (%)',
    classificationMethod: 'Equal-Interval Quintiles',
    source: 'APIIC / AP Economic Baseline (Estimated)',
    provenance: 'ESTIMATED',
    lastUpdatedDate: '2025-03-31',
    availableAt26DistrictLevel: true,
    missingDataExplanation: 'Uses industry GVA share proxy; granular project-level investment CSV pending.',
    supportsHistoricalSeries: false,
    extractor: (a) => a.district.industrySharePct,
    format: (v) => `${v.toFixed(1)}%`,
  },
  risk: {
    id: 'risk',
    label: 'Composite Development Risk',
    unit: 'Risk Score (0–100)',
    classificationMethod: 'Equal-Interval Quintiles (Inverted)',
    source: 'Derived Risk Engine (src/utils/analytics.ts)',
    provenance: 'ILLUSTRATIVE',
    lastUpdatedDate: '2026-12-27',
    availableAt26DistrictLevel: true,
    missingDataExplanation: 'Derived from illustrative structural & volatility metrics.',
    supportsHistoricalSeries: false,
    extractor: (a) => a.compositeRiskScore,
    format: (v) => `${v.toFixed(1)} / 100`,
  },
};

export function interpolateColorBlindSafe(t: number, invert = false): string {
  const stops = invert ? COLORBLIND_RISK_STOPS : COLORBLIND_SEQUENTIAL_STOPS;
  const clamped = Math.max(0, Math.min(1, t));
  return stops[Math.min(stops.length - 1, Math.floor(clamped * stops.length))];
}

export function buildThematicLegendStops(
  mode: ThematicMapMode,
  indicator: ThematicIndicatorMeta,
  minVal: number,
  maxVal: number
): LegendStop[] {
  if (!indicator.availableAt26DistrictLevel && (mode === 'choropleth' || mode === 'graduated-symbols')) {
    return [{ label: 'Unavailable at 26-district level', color: '#cbd5e1' }];
  }
  if (mode === 'lisa-clusters') {
    return Object.entries(LISA_CLUSTER_COLORS).map(([label, color]) => ({ label, color }));
  }
  if (mode === 'getis-ord-hotspots') {
    return Object.entries(GI_STAR_COLORS).map(([label, color]) => ({ label, color }));
  }
  if (mode === 'data-quality') {
    return [
      { label: 'Analytical Passed w/ Warnings', color: '#e69f00' },
      { label: 'Officially Verified', color: '#009e73' },
      { label: 'Failed / Missing', color: '#cc79a7' },
    ];
  }
  const stops = indicator.id === 'risk' ? COLORBLIND_RISK_STOPS : COLORBLIND_SEQUENTIAL_STOPS;
  const span = maxVal - minVal || 1;
  return stops.map((color, idx) => {
    const lo = minVal + (span * idx) / stops.length;
    const hi = minVal + (span * (idx + 1)) / stops.length;
    return {
      label: `${indicator.format(lo)} – ${indicator.format(hi)}`,
      color,
    };
  });
}

export function getDistrictFillColorForMode(
  districtId: string,
  analyticsRow: ComputedDistrictAnalytics | undefined,
  mode: ThematicMapMode,
  indicator: ThematicIndicatorMeta,
  selectedYear: string,
  minVal: number,
  maxVal: number,
  statsData: GisSpatialStatsResponse | null,
  qualityOverview: GisQualityOverviewReport | null
): string {
  if (!analyticsRow) return '#cbd5e1';

  if (mode === 'lisa-clusters') {
    const obs = statsData?.lisa?.units?.find((o) => o.id === districtId);
    return obs ? (LISA_CLUSTER_COLORS[obs.clusterType] ?? '#cbd5e1') : '#cbd5e1';
  }
  if (mode === 'getis-ord-hotspots') {
    const obs = statsData?.giStar?.units?.find((o) => o.id === districtId);
    if (!obs) return '#cbd5e1';
    return GI_STAR_COLORS[obs.hotspotType] ?? '#cbd5e1';
  }
  if (mode === 'data-quality') {
    const distLayer = qualityOverview?.layers.find((l) => l.layerId === 'layer-admin-districts-26');
    if (!distLayer) return '#e69f00';
    if (distLayer.certificationState === 'OFFICIALLY_VERIFIED') return '#009e73';
    if (distLayer.certificationState === 'QUALITY_FAILED') return '#cc79a7';
    return '#e69f00';
  }

  const val = indicator.extractor(analyticsRow, selectedYear);
  if (val === null || !Number.isFinite(val)) return '#cbd5e1';
  const span = maxVal - minVal || 1;
  return interpolateColorBlindSafe((val - minVal) / span, indicator.id === 'risk');
}

function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const safe = /^[=+\-@]/.test(str.trim()) ? `'${str}` : str;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildDistrictGisCsv(
  analytics: ComputedDistrictAnalytics[],
  indicator: ThematicIndicatorMeta,
  selectedYear: string
): string {
  const headers = [
    'districtId',
    'districtName',
    'region',
    'indicator',
    'year',
    'value',
    'unit',
    'provenance',
    'deiScore',
    'accessibilityScore',
  ];
  const rows = analytics.map((a) => {
    const val = indicator.extractor(a, selectedYear);
    return [
      a.district.id,
      a.district.name,
      a.district.region,
      indicator.label,
      selectedYear,
      val === null ? 'UNAVAILABLE' : val.toFixed(2),
      indicator.unit,
      indicator.provenance,
      a.deiScore.toFixed(2),
      a.accessibilityScore.toFixed(2),
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

export function buildSpatialStatsCsv(statsData: GisSpatialStatsResponse): string {
  const headers = [
    'districtId',
    'indicator',
    'weightingMethod',
    'localMoranI',
    'lisaCluster',
    'lisaFdrPValue',
    'giStarZ',
    'giStarClassification',
    'provenance',
  ];
  const lisaMap = new Map((statsData.lisa?.units ?? []).map((o) => [o.id, o]));
  const giMap = new Map((statsData.giStar?.units ?? []).map((o) => [o.id, o]));
  const ids = Array.from(new Set([...lisaMap.keys(), ...giMap.keys()]));

  const rows = ids.map((id) => {
    const l = lisaMap.get(id);
    const g = giMap.get(id);
    return [
      id,
      statsData.indicator,
      statsData.weightingMethod,
      l ? l.localI.toFixed(4) : '',
      l ? l.clusterType : '',
      l ? l.bhAdjustedPValue.toFixed(4) : '',
      g ? g.giStarZScore.toFixed(4) : '',
      g ? g.hotspotType : '',
      statsData.provenance.classification,
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}
