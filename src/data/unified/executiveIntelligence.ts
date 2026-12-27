import { AP_DISTRICTS } from '../apDistricts';
import type { ComputedDistrictAnalytics } from '../../types/economic';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS, formatInr, formatInrCrore } from '../../utils/analytics';
import {
  MANDAL_BENCHMARK_DISCREPANCY,
  resolveCanonicalDistrictId,
} from './administrativeStandard';
import type { UnifiedProvenanceClassification } from './canonicalTypes';
import { CANONICAL_INDICATOR_REGISTRY } from './indicatorRegistry';
import { defaultUnifiedDataService } from './unifiedDataService';

export interface ExecutiveFilterState {
  districtId: string | 'all';
  sector: 'all' | 'agriculture' | 'industry' | 'services';
  indicatorId: string | 'all';
  referencePeriod: string;
  provenance: UnifiedProvenanceClassification | 'all';
}

export interface ExecutiveKpiCard {
  id: string;
  indicatorId: string;
  label: string;
  valueFormatted: string;
  numericValue: number | null;
  unit: string;
  referencePeriod: string;
  comparisonPeriod: string | null;
  trendDirection: 'up' | 'down' | 'flat' | 'unavailable';
  provenance: UnifiedProvenanceClassification;
  publicationDate: string | null;
  sourceName: string;
  isMissing: boolean;
}

export interface ExecutiveInsight {
  id: string;
  title: string;
  supportingIndicator: string;
  referencePeriod: string;
  provenance: UnifiedProvenanceClassification;
  ruleExplanation: string;
  limitation: string;
}

export interface ExecutiveTrendPoint {
  period: string;
  observedOrBackcastGddpCr: number | null;
  seriesType: 'Back-casted Illustrative' | 'Baseline 2024-25';
}

export interface ExecutiveDataQualitySummary {
  datasetVersion: string;
  availableIndicatorsCount: number;
  missingIndicatorsCount: number;
  totalObservations: number;
  byProvenance: Record<UnifiedProvenanceClassification, number>;
  lastUpdatedDate: string;
  mandalDiscrepancyNote: string;
}

export function filterExecutiveAnalytics(
  analytics: ComputedDistrictAnalytics[],
  filters: ExecutiveFilterState
): ComputedDistrictAnalytics[] {
  let rows = [...analytics];
  if (filters.districtId !== 'all') {
    const resolved = resolveCanonicalDistrictId(filters.districtId);
    rows = resolved ? rows.filter((r) => r.district.id === resolved) : [];
  }
  return rows;
}

export function buildExecutiveKpiOverview(
  analytics: ComputedDistrictAnalytics[],
  filters: ExecutiveFilterState
): ExecutiveKpiCard[] {
  const scoped = filterExecutiveAnalytics(analytics, filters);
  const count = scoped.length;
  const sumGddp = scoped.reduce((s, r) => s + r.district.gddpCurrentCr, 0);
  const avgPci =
    count > 0
      ? Math.round(scoped.reduce((s, r) => s + r.district.perCapitaIncomeRs, 0) / count)
      : null;
  const avgGrowth =
    count > 0
      ? Number((scoped.reduce((s, r) => s + r.district.realGrowthPct, 0) / count).toFixed(2))
      : null;
  const avgAgri =
    count > 0
      ? Number((scoped.reduce((s, r) => s + r.district.agricultureSharePct, 0) / count).toFixed(1))
      : null;
  const avgInd =
    count > 0
      ? Number((scoped.reduce((s, r) => s + r.district.industrySharePct, 0) / count).toFixed(1))
      : null;
  const avgServ =
    count > 0
      ? Number((scoped.reduce((s, r) => s + r.district.servicesSharePct, 0) / count).toFixed(1))
      : null;
  const avgWpr =
    count > 0
      ? Number(
          (
            scoped.reduce((s, r) => s + r.district.workforceParticipationPct, 0) / count
          ).toFixed(1)
        )
      : null;
  const avgAcc =
    count > 0
      ? Number((scoped.reduce((s, r) => s + r.accessibilityScore, 0) / count).toFixed(1))
      : null;

  const sectorValue =
    filters.sector === 'agriculture'
      ? avgAgri
      : filters.sector === 'industry'
        ? avgInd
        : avgServ;

  const cards: ExecutiveKpiCard[] = [
    {
      id: 'kpi-gsdp',
      indicatorId: 'IND-ECON-GDDP-CUR',
      label: count === 1 ? 'District GDDP (Current)' : 'Statewide GSDP / Sum GDDP',
      valueFormatted: count > 0 ? formatInrCrore(sumGddp) : 'N/A',
      numericValue: count > 0 ? sumGddp : null,
      unit: 'INR Crore',
      referencePeriod: filters.referencePeriod,
      comparisonPeriod: '2023-24 (Back-casted)',
      trendDirection: avgGrowth !== null && avgGrowth > 0 ? 'up' : 'flat',
      provenance: 'ILLUSTRATIVE',
      publicationDate: '2025-03-31',
      sourceName: 'AP DES Analytical Baseline (DS-001)',
      isMissing: count === 0,
    },
    {
      id: 'kpi-pci',
      indicatorId: 'IND-ECON-PCI',
      label: 'Per Capita Income (Mean)',
      valueFormatted: avgPci !== null ? formatInr(avgPci) : 'N/A',
      numericValue: avgPci,
      unit: 'INR / Person / Yr',
      referencePeriod: filters.referencePeriod,
      comparisonPeriod: null,
      trendDirection: 'unavailable',
      provenance: 'ILLUSTRATIVE',
      publicationDate: '2025-03-31',
      sourceName: 'AP DES Baseline (25/26 PCI Reconciliation Pending)',
      isMissing: avgPci === null,
    },
    {
      id: 'kpi-growth',
      indicatorId: 'IND-ECON-GDDP-CON',
      label: 'Real GSDP / GDDP Growth',
      valueFormatted: avgGrowth !== null ? `+${avgGrowth}%` : 'N/A',
      numericValue: avgGrowth,
      unit: '% YoY',
      referencePeriod: filters.referencePeriod,
      comparisonPeriod: '2023-24',
      trendDirection: avgGrowth !== null && avgGrowth > 0 ? 'up' : 'flat',
      provenance: 'ILLUSTRATIVE',
      publicationDate: '2025-03-31',
      sourceName: 'AP DES Analytical Baseline',
      isMissing: avgGrowth === null,
    },
    {
      id: 'kpi-sector',
      indicatorId: 'IND-AGRI-GVA-SHARE',
      label: `Sectoral Share (${filters.sector === 'all' ? 'Services' : filters.sector})`,
      valueFormatted: sectorValue !== null ? `${sectorValue}%` : 'N/A',
      numericValue: sectorValue,
      unit: '% GVA',
      referencePeriod: filters.referencePeriod,
      comparisonPeriod: null,
      trendDirection: 'unavailable',
      provenance: 'ILLUSTRATIVE',
      publicationDate: '2025-03-31',
      sourceName: 'AP Socio-Economic Survey Baseline',
      isMissing: sectorValue === null,
    },
    {
      id: 'kpi-fiscal-deficit',
      indicatorId: 'IND-FISC-REVENUE-RATIO',
      label: 'District Fiscal Deficit',
      valueFormatted: 'MISSING — Not Reported',
      numericValue: null,
      unit: '% GSDP',
      referencePeriod: filters.referencePeriod,
      comparisonPeriod: null,
      trendDirection: 'unavailable',
      provenance: 'MISSING',
      publicationDate: null,
      sourceName: 'AP Finance Dept (State-Level Budget Only)',
      isMissing: true,
    },
    {
      id: 'kpi-capex',
      indicatorId: 'IND-FISC-CAPEX-ALLOC',
      label: 'District Capital Expenditure',
      valueFormatted: 'MISSING — Not Reported',
      numericValue: null,
      unit: 'INR Crore',
      referencePeriod: filters.referencePeriod,
      comparisonPeriod: null,
      trendDirection: 'unavailable',
      provenance: 'MISSING',
      publicationDate: null,
      sourceName: 'AP State Budget (Disaggregated Actuals Missing)',
      isMissing: true,
    },
    {
      id: 'kpi-revenue',
      indicatorId: 'IND-FISC-REVENUE-RATIO',
      label: 'District Revenue Receipts',
      valueFormatted: 'MISSING — Not Reported',
      numericValue: null,
      unit: 'INR Crore',
      referencePeriod: filters.referencePeriod,
      comparisonPeriod: null,
      trendDirection: 'unavailable',
      provenance: 'MISSING',
      publicationDate: null,
      sourceName: 'AP Finance Dept (Pending District Ingestion)',
      isMissing: true,
    },
    {
      id: 'kpi-employment',
      indicatorId: 'IND-EMP-WPR-PCT',
      label: 'Workforce Participation',
      valueFormatted: avgWpr !== null ? `${avgWpr}%` : 'N/A',
      numericValue: avgWpr,
      unit: '% Population',
      referencePeriod: '2011-Census / PLFS Scale',
      comparisonPeriod: null,
      trendDirection: 'unavailable',
      provenance: 'ESTIMATED',
      publicationDate: '2011-03-31',
      sourceName: 'Census / PLFS Calibrated Estimate',
      isMissing: avgWpr === null,
    },
    {
      id: 'kpi-agriculture',
      indicatorId: 'IND-AGRI-GVA-SHARE',
      label: 'Agriculture GVA Share',
      valueFormatted: avgAgri !== null ? `${avgAgri}%` : 'N/A',
      numericValue: avgAgri,
      unit: '% GVA',
      referencePeriod: filters.referencePeriod,
      comparisonPeriod: null,
      trendDirection: 'unavailable',
      provenance: 'ILLUSTRATIVE',
      publicationDate: '2025-03-31',
      sourceName: 'AP DES Analytical Baseline',
      isMissing: avgAgri === null,
    },
    {
      id: 'kpi-livestock',
      indicatorId: 'IND-LIVE-26-DISAGG',
      label: 'Livestock (26-District)',
      valueFormatted: 'MISSING (13-District Census Only)',
      numericValue: null,
      unit: 'Headcount',
      referencePeriod: '2019',
      comparisonPeriod: '2007 (13-District)',
      trendDirection: 'unavailable',
      provenance: 'MISSING',
      publicationDate: '2019-10-16',
      sourceName: 'DAHD 20th Livestock Census',
      isMissing: true,
    },
    {
      id: 'kpi-infra',
      indicatorId: 'IND-INFRA-ACCESSIBILITY',
      label: 'Infrastructure Accessibility',
      valueFormatted: avgAcc !== null ? `${avgAcc} / 100` : 'N/A',
      numericValue: avgAcc,
      unit: 'Score (0-100)',
      referencePeriod: '2026-12-27',
      comparisonPeriod: null,
      trendDirection: 'unavailable',
      provenance: 'ESTIMATED',
      publicationDate: '2026-12-27',
      sourceName: 'Stage 6 Haversine Proximity (Road Network Missing)',
      isMissing: avgAcc === null,
    },
    {
      id: 'kpi-investment',
      indicatorId: 'IND-INV-INDUSTRY-SHARE',
      label: 'Industry Share (Investment Proxy)',
      valueFormatted: avgInd !== null ? `${avgInd}%` : 'N/A',
      numericValue: avgInd,
      unit: '% GVA',
      referencePeriod: filters.referencePeriod,
      comparisonPeriod: null,
      trendDirection: 'unavailable',
      provenance: 'ESTIMATED',
      publicationDate: '2025-03-31',
      sourceName: 'APIIC / AP DES Proxy',
      isMissing: avgInd === null,
    },
  ];

  return cards.filter((c) => {
    if (filters.indicatorId !== 'all' && c.indicatorId !== filters.indicatorId) return false;
    if (filters.provenance !== 'all' && c.provenance !== filters.provenance) return false;
    return true;
  });
}

export function buildExecutiveTrendSeries(
  analytics: ComputedDistrictAnalytics[],
  districtId: string | 'all'
): ExecutiveTrendPoint[] {
  const scoped =
    districtId === 'all'
      ? analytics
      : analytics.filter((a) => a.district.id === resolveCanonicalDistrictId(districtId));

  const years = [2019, 2020, 2021, 2022, 2023, 2024];
  const series: ExecutiveTrendPoint[] = years.map((yr) => {
    let sum = 0;
    let found = false;
    for (const row of scoped) {
      const pt = row.district.history.find((h) => h.year === yr);
      if (pt) {
        sum += pt.gddpCurrentCr;
        found = true;
      }
    }
    return {
      period: `${yr}-${String(yr + 1).slice(2)}`,
      observedOrBackcastGddpCr: found ? Number(sum.toFixed(1)) : null,
      seriesType: 'Back-casted Illustrative',
    };
  });

  const baselineSum = scoped.reduce((s, r) => s + r.district.gddpCurrentCr, 0);
  series.push({
    period: '2024-25',
    observedOrBackcastGddpCr: scoped.length > 0 ? Number(baselineSum.toFixed(1)) : null,
    seriesType: 'Baseline 2024-25',
  });
  return series;
}

export function buildExecutiveInsights(
  analytics: ComputedDistrictAnalytics[],
  filters: ExecutiveFilterState
): ExecutiveInsight[] {
  const scoped = filterExecutiveAnalytics(analytics, filters);
  const sortedByGddp = [...scoped].sort(
    (a, b) => b.district.gddpCurrentCr - a.district.gddpCurrentCr
  );
  const totalGddp = scoped.reduce((s, r) => s + r.district.gddpCurrentCr, 0);
  const top3Sum = sortedByGddp.slice(0, 3).reduce((s, r) => s + r.district.gddpCurrentCr, 0);
  const top3Share = totalGddp > 0 ? ((top3Sum / totalGddp) * 100).toFixed(1) : '0.0';

  return [
    {
      id: 'ins-concentration',
      title: `Top-3 District Output Concentration (${top3Share}% of Scoped GDDP)`,
      supportingIndicator: 'IND-ECON-GDDP-CUR',
      referencePeriod: filters.referencePeriod,
      provenance: 'ILLUSTRATIVE',
      ruleExplanation: `Computed as sum of top 3 districts (${sortedByGddp
        .slice(0, 3)
        .map((d) => d.district.name)
        .join(', ')}) divided by scoped total.`,
      limitation: 'Descriptive concentration metric only; not a causal policy prescription.',
    },
    {
      id: 'ins-fiscal-gap',
      title: 'District-Level Fiscal Actuals Unavailable',
      supportingIndicator: 'IND-FISC-CAPEX-ALLOC',
      referencePeriod: filters.referencePeriod,
      provenance: 'MISSING',
      ruleExplanation:
        'District fiscal deficit, revenue receipts, and capital expenditure actuals are not present in DS-001.',
      limitation: 'Displayed explicitly as MISSING rather than coerced to zero.',
    },
    {
      id: 'ins-mandal-pci',
      title: 'PCI Reconciliation & 680 vs 679 Mandal Discrepancy Active',
      supportingIndicator: 'IND-ECON-PCI',
      referencePeriod: '2024-25 / 2011 Scale',
      provenance: 'ILLUSTRATIVE',
      ruleExplanation:
        '25/26 districts exhibit >1% divergence between reported PCI and NDDP/population; baseline mandals sum to 680 vs 679 official.',
      limitation: 'Requires official AP DES 2024–25 population projection and Gazette mandal list.',
    },
  ];
}

export function buildExecutiveDataQualitySummary(): ExecutiveDataQualitySummary {
  const versionInfo = defaultUnifiedDataService.getDatasetVersionInfo();
  const allObs = defaultUnifiedDataService.getObservations({ referencePeriod: '2024-25' });
  const byProvenance: Record<UnifiedProvenanceClassification, number> = {
    OFFICIAL_VERIFIED: 0,
    OFFICIAL_UNVERIFIED: 0,
    ESTIMATED: 0,
    ILLUSTRATIVE: 0,
    MISSING: 0,
  };
  for (const o of allObs) {
    byProvenance[o.provenanceClassification] += 1;
  }

  return {
    datasetVersion: versionInfo.datasetVersion,
    availableIndicatorsCount: CANONICAL_INDICATOR_REGISTRY.filter(
      (i) => i.availabilityStatus === 'available'
    ).length,
    missingIndicatorsCount: CANONICAL_INDICATOR_REGISTRY.filter(
      (i) => i.availabilityStatus === 'missing'
    ).length,
    totalObservations: allObs.length,
    byProvenance,
    lastUpdatedDate: '2025-03-31',
    mandalDiscrepancyNote: MANDAL_BENCHMARK_DISCREPANCY.note,
  };
}

export function getDefaultExecutiveAnalytics(): ComputedDistrictAnalytics[] {
  return computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
}
