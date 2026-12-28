import type {
  District26Profile,
  IntegratedModuleBinding,
  OrchestratedAiTask,
  ScenarioProjectionResult,
} from '../core/types';
import type { InvestmentPrioritizationResult } from '../engines/investmentPrioritizationEngine';
import type {
  GisSpatialIntelligenceBundle,
  LivestockHistoricalIntelligenceBundle,
} from '../engines/livestockAndGisEngine';
import type {
  DatasetQualityScorecard,
  SectoralDomainCoverageRecord,
  StateFiscalYearSummary,
  StateRevenueHeadRow,
  StateSectoralExpenditureRow,
} from '../../ch6/pipeline/types';

export interface Ch7PrebuiltBundle {
  generatedAt: string;
  release: string;
  snapshotVersion: string;
  allRawChecksumsValid: boolean;
  rawChecksumAudit: Array<{
    datasetId: string;
    relativePath: string;
    expectedSha256: string;
    actualSha256: string;
    verified: boolean;
    bytes: number;
  }>;
  overallQualityScore: number;
  qualityScorecards: DatasetQualityScorecard[];
  moduleBindings: IntegratedModuleBinding[];
  sectoralDomains10: SectoralDomainCoverageRecord[];
  economicComparison2023_24: {
    stateTotalGddpCr: number;
    stateAvgPerCapitaRs: number;
    indiaPerCapita2023_24Rs: number;
    top5DistrictSharePct: number;
    bottom5DistrictSharePct: number;
    pciMaxToMinRatio: number;
    districtPciGini: number;
    regionalBreakdown: Array<{
      region: string;
      districtCount: number;
      totalGddp2023_24Cr: number;
      stateGddpSharePct: number;
      weightedPerCapitaRs: number;
      totalGeoAreaSqKm: number;
      economicDensityCrPerSqKm: number;
      totalMandals2022: number;
      totalLgdVillages: number;
    }>;
  };
  stateVerified2024_25Fae: {
    agricultureSharePct: number;
    industrySharePct: number;
    servicesSharePct: number;
    agricultureRealGrowthPct: number;
    industryRealGrowthPct: number;
    servicesRealGrowthPct: number;
  };
  fiscalSustainability: {
    yearlyDiagnostics: Array<{
      fiscalYear: string;
      estimateStage: string;
      fiscalDeficitPctGsdp: number;
      frbmNormPct: number;
      frbmBreachPctPoints: number;
      revenueDeficitPctGsdp: number;
      capexToNetExpenditurePct: number | null;
      interestToRevenueReceiptsPct: number | null;
      pensionAndInterestToRevenueReceiptsPct: number | null;
      ownTaxToRevenueReceiptsPct: number | null;
      borrowingsToNetExpenditurePct: number;
    }>;
    cagOffBudgetBorrowingsCr: number;
    cagOffBudgetAsOfDate: string;
    historicalCapexExecutionPct: number;
    topSectoralAllocations2024_25Be: Array<{
      sector: string;
      be2024_25Cr: number;
      shareOfNetExpPct: number;
    }>;
    districtFiscalStatus: string;
  };
  stateFiscalHeadline: StateFiscalYearSummary[];
  stateRevenueHeads: StateRevenueHeadRow[];
  stateSectoralAllocations: StateSectoralExpenditureRow[];
  vision2047StateScenarios: Array<{
    scenario: string;
    assumedRealCagrPct: number;
    state2030_31RealGsdpLakhCr: number;
    state2047RealGsdpLakhCr: number;
    state2047RangeLowLakhCr: number;
    state2047RangeHighLakhCr: number;
    uncertaintyBandPctAt2047: number;
  }>;
  profiles: District26Profile[];
  prioritization: InvestmentPrioritizationResult;
  livestock: LivestockHistoricalIntelligenceBundle;
  gis: GisSpatialIntelligenceBundle;
  defaultScenarios: {
    conservative: ScenarioProjectionResult;
    baseline: ScenarioProjectionResult;
    optimistic: ScenarioProjectionResult;
  };
  initialAiTasks: OrchestratedAiTask[];
}

export type Ch7ViewId =
  | 'state_intelligence'
  | 'district_explorer'
  | 'sector_analysis'
  | 'investment_matrix'
  | 'forecasting'
  | 'scenario_lab'
  | 'gis_intelligence'
  | 'livestock_rural'
  | 'vision_2047'
  | 'ai_research'
  | 'report_centre';

export function formatInr(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'Unavailable';
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export function formatCr(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'Unavailable';
  return `₹${Math.round(n).toLocaleString('en-IN')} Cr`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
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

export function buildCsvExport(bundle: Ch7PrebuiltBundle): string {
  const rankById = new Map(bundle.prioritization.districtRankings.map((r) => [r.districtId, r]));
  const headers = [
    'District',
    'LGD_Code',
    'Region',
    'DES_2023_24_GDDP_Cr',
    'DES_2023_24_PCI_INR',
    'State_Share_Pct',
    'Geodesic_Area_SqKm',
    'Economic_Density_Cr_SqKm',
    'Gazette_Mandals_2022',
    'Active_LGD_Mandals',
    'LGD_Villages',
    'Heuristic_Priority_Index_Not_Official',
    'Risk_Adjusted_Index',
    'Livestock_2019_26Dist_Actual',
    'CFMS_District_Capex_Cr',
    'Baseline_2034_Conditional_Cr',
    'Baseline_2047_Conditional_Cr',
  ];
  const esc = (v: unknown): string => {
    const s = v === null || v === undefined ? 'UNAVAILABLE_OFFICIAL_DATA' : String(v);
    return s.includes(',') ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = bundle.profiles.map((p) => {
    const r = rankById.get(p.districtId);
    return [
      p.districtName,
      p.lgdDistrictCode,
      p.region,
      p.gddp2023_24Cr.value,
      p.perCapitaGdp2023_24Rs.value,
      p.stateSharePct.value,
      p.geoAreaSqKm.value,
      p.economicDensityCrPerSqKm.value,
      p.gazetteMandals2022,
      p.lgdActiveMandals,
      p.lgdVillagesCount,
      r?.districtInvestmentPriorityIndex ?? '',
      r?.riskAdjustedScore ?? '',
      p.livestock.district26Actual2019.value,
      p.fiscal.districtAuditedCapexCr.value,
      p.conditionalForecasts.baseline2034RealCr,
      p.conditionalForecasts.baseline2047RealCr,
    ]
      .map(esc)
      .join(',');
  });
  return [
    `# VIJAYAAP Chapter 7 Verified 26-District Export | Source Snapshot ${bundle.snapshotVersion} | Quality ${bundle.overallQualityScore}/100`,
    `# LIMITATIONS: Heuristic Priority Index is NOT an official govt ranking. 26-district livestock & district CFMS fiscal accounts are UNAVAILABLE_OFFICIAL_DATA. 2034/2047 figures are conditional scenarios.`,
    headers.join(','),
    ...rows,
  ].join('\n');
}

export function buildMarkdownBrief(bundle: Ch7PrebuiltBundle): string {
  const econ = bundle.economicComparison2023_24;
  return [
    `# VIJAYAAP Chapter 7 — Executive Decision-Support Brief`,
    ``,
    `- **Release:** ${bundle.release} | **Source Snapshot:** ${bundle.snapshotVersion} | **Composite Quality:** ${bundle.overallQualityScore}/100`,
    `- **FY 2023–24 Verified 26-District GDDP:** ₹${econ.stateTotalGddpCr.toLocaleString('en-IN')} Cr | **State Avg PCI:** ₹${econ.stateAvgPerCapitaRs.toLocaleString('en-IN')} (India ₹${econ.indiaPerCapita2023_24Rs.toLocaleString('en-IN')})`,
    `- **Spatial Disparity:** Top-5 Share ${econ.top5DistrictSharePct}% vs Bottom-5 ${econ.bottom5DistrictSharePct}% | PCI Ratio ${econ.pciMaxToMinRatio}x | Gini ${econ.districtPciGini}`,
    `- **Governance & Limitations:** Heuristic Priority Index is NOT an official Government of AP ranking. 26-district 2019 livestock headcounts and district CFMS fiscal disbursements are explicitly UNAVAILABLE_OFFICIAL_DATA. 2034 and 2047 figures are conditional scenario projections, not guaranteed forecasts.`,
    ``,
    `## Top 5 Districts (Heuristic Decision-Support Priority Index)`,
    ...bundle.prioritization.districtRankings
      .slice(0, 5)
      .map(
        (r) =>
          `${r.priorityRank}. **${r.districtName}** (${r.region}): Index ${r.districtInvestmentPriorityIndex}/100 (Risk-Adjusted ${r.riskAdjustedScore}/100) — ${r.priorityBand}`
      ),
  ].join('\n');
}
