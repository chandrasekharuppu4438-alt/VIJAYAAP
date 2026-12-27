import type {
  CrosswalkRecord,
  DistrictRecord,
  HistoricalLivestockRecord,
  IndicatorClassification,
} from '../types/economic';
import { AP_DISTRICTS } from '../data/apDistricts';
import {
  DATA_SOURCE_REGISTRY,
  DISTRICT_CROSSWALK,
  HISTORICAL_LIVESTOCK_13,
} from '../data/apSupplemental';

export type ValidationRuleId =
  | 'duplicate_detection'
  | 'missing_values'
  | 'invalid_units'
  | 'invalid_district_names'
  | 'boundary_consistency'
  | 'year_consistency'
  | 'outlier_detection'
  | 'cross_source_reconciliation'
  | 'formula_validation'
  | 'historical_continuity'
  | 'source_provenance';

export interface ValidationFinding {
  ruleId: ValidationRuleId;
  severity: 'error' | 'warning' | 'info';
  scope: string;
  message: string;
  affectedCount: number;
}

export interface PciReconciliationRow {
  districtId: string;
  districtName: string;
  nddpCurrentCr: number;
  populationLakhs: number;
  reportedPciRs: number;
  impliedPciRs: number;
  deltaPct: number;
  within1Pct: boolean;
}

export interface DomainQualityDimensions {
  sourceReliability: number;
  geographyCoverage: number;
  missingDataScore: number;
  validationPassRate: number;
}

export interface IndicatorProvenanceSummary {
  domain: string;
  classification: IndicatorClassification;
  geographyLevel: string;
  referenceYear: string;
  recordCount: number;
  qualityScore: number;
  dimensions: DomainQualityDimensions;
  notes: string;
}

export interface DataQualityScorecard {
  generatedAtUtc: string;
  isOfficialCertification: false;
  weights: {
    sourceReliability: 0.3;
    geographyCoverage: 0.2;
    missingDataPenalty: 0.25;
    validationPassRate: 0.25;
  };
  overallScore: number;
  totalDistricts: number;
  totalMandalsReported: number;
  officialMandalsCount: number;
  pciMatchedCount: number;
  pciMismatchedCount: number;
  livestock2019ReportedTotal: number;
  livestock2019OfficialTotal: number;
  missingOfficialDatasetsCount: number;
  findings: ValidationFinding[];
  pciReconciliation: PciReconciliationRow[];
  domainProvenance: IndicatorProvenanceSummary[];
}

export const OFFICIAL_AP_MANDAL_COUNT = 679;
export const OFFICIAL_DAHD_2019_CATTLE = 4_600_087;
export const OFFICIAL_DAHD_2019_BUFFALO = 6_219_499;
export const OFFICIAL_DAHD_2019_TOTAL = OFFICIAL_DAHD_2019_CATTLE + OFFICIAL_DAHD_2019_BUFFALO;

export const QUALITY_SCORE_WEIGHTS = {
  sourceReliability: 0.3 as const,
  geographyCoverage: 0.2 as const,
  missingDataPenalty: 0.25 as const,
  validationPassRate: 0.25 as const,
};

const SOURCE_RELIABILITY_BY_CLASSIFICATION: Record<IndicatorClassification, number> = {
  OFFICIAL_VERIFIED: 100,
  DERIVED_FROM_OFFICIAL: 85,
  OFFICIAL_PENDING_VALIDATION: 65,
  ESTIMATED: 45,
  ILLUSTRATIVE: 30,
  MISSING: 0,
};

export function computeWeightedDomainScore(dimensions: DomainQualityDimensions): number {
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const weighted =
    clamp(dimensions.sourceReliability) * QUALITY_SCORE_WEIGHTS.sourceReliability +
    clamp(dimensions.geographyCoverage) * QUALITY_SCORE_WEIGHTS.geographyCoverage +
    clamp(dimensions.missingDataScore) * QUALITY_SCORE_WEIGHTS.missingDataPenalty +
    clamp(dimensions.validationPassRate) * QUALITY_SCORE_WEIGHTS.validationPassRate;
  return Number(weighted.toFixed(2));
}

export function computeDataQualityScorecard(
  districts: DistrictRecord[] = AP_DISTRICTS,
  livestock13: HistoricalLivestockRecord[] = HISTORICAL_LIVESTOCK_13,
  crosswalk: CrosswalkRecord[] = DISTRICT_CROSSWALK
): DataQualityScorecard {
  const findings: ValidationFinding[] = [];

  // 1. Duplicate detection
  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];
  for (const d of districts) {
    if (seenIds.has(d.id)) duplicateIds.push(d.id);
    seenIds.add(d.id);
  }
  if (duplicateIds.length > 0) {
    findings.push({
      ruleId: 'duplicate_detection',
      severity: 'error',
      scope: 'apDistricts',
      message: `Duplicate district IDs detected: ${duplicateIds.join(', ')}`,
      affectedCount: duplicateIds.length,
    });
  }

  // 2. Missing value detection & 3. Invalid units
  let missingCount = 0;
  let invalidUnitCount = 0;
  for (const d of districts) {
    if (
      !Number.isFinite(d.gddpCurrentCr) ||
      !Number.isFinite(d.nddpCurrentCr) ||
      !Number.isFinite(d.perCapitaIncomeRs) ||
      !Number.isFinite(d.populationLakhs)
    ) {
      missingCount += 1;
    }
    if (d.gddpCurrentCr <= 0 || d.nddpCurrentCr <= 0 || d.populationLakhs <= 0 || d.perCapitaIncomeRs <= 0) {
      invalidUnitCount += 1;
    }
  }
  if (missingCount > 0) {
    findings.push({
      ruleId: 'missing_values',
      severity: 'error',
      scope: 'apDistricts',
      message: `${missingCount} district record(s) contain non-finite numeric fields.`,
      affectedCount: missingCount,
    });
  }
  if (invalidUnitCount > 0) {
    findings.push({
      ruleId: 'invalid_units',
      severity: 'error',
      scope: 'apDistricts',
      message: `${invalidUnitCount} district record(s) have non-positive economic or population values.`,
      affectedCount: invalidUnitCount,
    });
  }

  // 4. Invalid district names
  const invalidNames = districts.filter((d) => !d.name || d.name.trim().length < 2);
  if (invalidNames.length > 0) {
    findings.push({
      ruleId: 'invalid_district_names',
      severity: 'error',
      scope: 'apDistricts',
      message: `${invalidNames.length} district record(s) have invalid names.`,
      affectedCount: invalidNames.length,
    });
  }

  // 5. Boundary consistency (26 districts & 679 mandals)
  const totalMandalsReported = districts.reduce((sum, d) => sum + d.mandals, 0);
  const crosswalkMandals = crosswalk.reduce((sum, r) => {
    const match = /^(\d+)/.exec(r.mandalsTransferred);
    return sum + (match ? Number(match[1]) : 0);
  }, 0);
  if (districts.length !== 26 || totalMandalsReported !== OFFICIAL_AP_MANDAL_COUNT || crosswalkMandals !== OFFICIAL_AP_MANDAL_COUNT) {
    findings.push({
      ruleId: 'boundary_consistency',
      severity: 'warning',
      scope: 'apDistricts / DISTRICT_CROSSWALK',
      message: `Mandal sum is ${totalMandalsReported} (crosswalk ${crosswalkMandals}) vs official ${OFFICIAL_AP_MANDAL_COUNT} mandals across 26 districts (G.O.Ms.No. 165–192, Apr 2022).`,
      affectedCount: Math.abs(totalMandalsReported - OFFICIAL_AP_MANDAL_COUNT),
    });
  }

  // 6. Year consistency (population ~2011 Census scale vs 2024-25 GDDP)
  const totalPopLakhs = Number(districts.reduce((s, d) => s + d.populationLakhs, 0).toFixed(2));
  if (totalPopLakhs < 505) {
    findings.push({
      ruleId: 'year_consistency',
      severity: 'warning',
      scope: 'apDistricts.populationLakhs',
      message: `Aggregate population (${totalPopLakhs} Lakhs) reflects ~2011 Census scale while GDDP/PCI reflect 2024–25 baselines.`,
      affectedCount: districts.length,
    });
  }

  // 7. Outlier detection (|Z| > 3.0 on perCapitaIncomeRs)
  const pciVals = districts.map((d) => d.perCapitaIncomeRs);
  const pciMean = pciVals.reduce((s, v) => s + v, 0) / Math.max(1, pciVals.length);
  const pciStd = Math.sqrt(
    pciVals.reduce((s, v) => s + (v - pciMean) ** 2, 0) / Math.max(1, pciVals.length)
  );
  const outlierDistricts =
    pciStd > 0
      ? districts.filter((d) => Math.abs((d.perCapitaIncomeRs - pciMean) / pciStd) > 3.0)
      : [];
  if (outlierDistricts.length > 0) {
    findings.push({
      ruleId: 'outlier_detection',
      severity: 'info',
      scope: 'apDistricts.perCapitaIncomeRs',
      message: `Statistical PCI outliers (|Z| > 3): ${outlierDistricts.map((d) => d.name).join(', ')}.`,
      affectedCount: outlierDistricts.length,
    });
  }

  // 8. Cross-source reconciliation (Livestock 2019 vs Official DAHD)
  const livestock2019ReportedTotal = livestock13.reduce(
    (sum, r) => sum + r.cattle2019 + r.buffalo2019,
    0
  );
  const livestockMatchesDahd = Math.abs(livestock2019ReportedTotal - OFFICIAL_DAHD_2019_TOTAL) <= 500_000;
  if (!livestockMatchesDahd) {
    findings.push({
      ruleId: 'cross_source_reconciliation',
      severity: 'warning',
      scope: 'HISTORICAL_LIVESTOCK_13',
      message: `Bundled 2019 Cattle+Buffalo total (${livestock2019ReportedTotal.toLocaleString('en-IN')}) diverges from official DAHD 20th Livestock Census (${OFFICIAL_DAHD_2019_TOTAL.toLocaleString('en-IN')}).`,
      affectedCount: livestock13.length,
    });
  }

  // 9. Formula validation (PCI = (NDDP * 100) / Population & GVA shares = 100%)
  const pciReconciliation: PciReconciliationRow[] = districts.map((d) => {
    const impliedPciRs = Math.round((d.nddpCurrentCr * 100) / d.populationLakhs);
    const deltaPct = Number(
      (((d.perCapitaIncomeRs - impliedPciRs) / Math.max(1, impliedPciRs)) * 100).toFixed(2)
    );
    return {
      districtId: d.id,
      districtName: d.name,
      nddpCurrentCr: d.nddpCurrentCr,
      populationLakhs: d.populationLakhs,
      reportedPciRs: d.perCapitaIncomeRs,
      impliedPciRs,
      deltaPct,
      within1Pct: Math.abs(deltaPct) <= 1.0,
    };
  });
  const pciMatchedCount = pciReconciliation.filter((r) => r.within1Pct).length;
  const pciMismatchedCount = pciReconciliation.length - pciMatchedCount;
  if (pciMismatchedCount > 0) {
    findings.push({
      ruleId: 'formula_validation',
      severity: 'warning',
      scope: 'apDistricts.perCapitaIncomeRs',
      message: `${pciMismatchedCount}/${districts.length} districts diverge >1% from PCI = (NDDP_Cr * 100) / Population_Lakhs.`,
      affectedCount: pciMismatchedCount,
    });
  }

  const gvaMismatch = districts.filter(
    (d) => Math.abs(d.agricultureSharePct + d.industrySharePct + d.servicesSharePct - 100) > 0.5
  );
  if (gvaMismatch.length > 0) {
    findings.push({
      ruleId: 'formula_validation',
      severity: 'error',
      scope: 'apDistricts.gvaShares',
      message: `${gvaMismatch.length} district(s) have sectoral GVA shares not summing to 100% (±0.5%).`,
      affectedCount: gvaMismatch.length,
    });
  }

  // 10. Historical continuity (uniform NDDP/GDDP & deflator ratio check)
  const nddpRatios = districts.map((d) => d.nddpCurrentCr / d.gddpCurrentCr);
  const ratioSpan = Math.max(...nddpRatios) - Math.min(...nddpRatios);
  if (ratioSpan < 0.01) {
    findings.push({
      ruleId: 'historical_continuity',
      severity: 'info',
      scope: 'apDistricts.history',
      message: `Uniform NDDP/GDDP ratio (~0.900, span ${ratioSpan.toFixed(4)}) and back-casted 2019–2024 series detected pending official DES panel ingestion.`,
      affectedCount: districts.length,
    });
  }

  // 11. Source provenance validation
  const missingOfficialDatasetsCount = DATA_SOURCE_REGISTRY.filter(
    (s) => s.classification === 'MISSING' || s.classification === 'ILLUSTRATIVE'
  ).length;
  const unverifiedSources = DATA_SOURCE_REGISTRY.filter(
    (s) => s.classification !== 'OFFICIAL_VERIFIED'
  );
  if (unverifiedSources.length > 0) {
    findings.push({
      ruleId: 'source_provenance',
      severity: 'warning',
      scope: 'DATA_SOURCE_REGISTRY',
      message: `${unverifiedSources.length}/${DATA_SOURCE_REGISTRY.length} registry sources lack ingested official raw files & SHA-256 checksums.`,
      affectedCount: unverifiedSources.length,
    });
  }

  // Deterministic dynamic scoring per domain (never inflates missing/illustrative data)
  const distCoveragePct = Math.min(100, (districts.length / 26) * 100);
  const orig13CoveragePct = Math.min(100, (livestock13.length / 13) * 100);
  const mandalCoveragePct = Math.min(
    100,
    (Math.min(crosswalkMandals, OFFICIAL_AP_MANDAL_COUNT) / OFFICIAL_AP_MANDAL_COUNT) * 100
  );

  const econDimensions: DomainQualityDimensions = {
    sourceReliability: SOURCE_RELIABILITY_BY_CLASSIFICATION.ILLUSTRATIVE,
    geographyCoverage: Number(distCoveragePct.toFixed(2)),
    missingDataScore: Number(Math.max(0, 100 - (missingCount / Math.max(1, districts.length)) * 100 - 40).toFixed(2)), // -40 penalty for back-casted 2019-2024 & missing DES raw file
    validationPassRate: Number((((pciMatchedCount / Math.max(1, districts.length)) * 50) + (((districts.length - gvaMismatch.length) / Math.max(1, districts.length)) * 50)).toFixed(2)),
  };

  const demoDimensions: DomainQualityDimensions = {
    sourceReliability: SOURCE_RELIABILITY_BY_CLASSIFICATION.ESTIMATED,
    geographyCoverage: Number(distCoveragePct.toFixed(2)),
    missingDataScore: totalPopLakhs < 505 ? 45 : 90, // 2011 Census scale vs 2024-25 GDDP reference period
    validationPassRate: invalidUnitCount === 0 ? 75 : 40,
  };

  const livestockDimensions: DomainQualityDimensions = {
    sourceReliability: SOURCE_RELIABILITY_BY_CLASSIFICATION.ILLUSTRATIVE,
    geographyCoverage: Number(orig13CoveragePct.toFixed(2)),
    missingDataScore: 50, // Missing district-level DAHD 2007/2019 raw files
    validationPassRate: livestockMatchesDahd ? 100 : 40,
  };

  const crosswalkDimensions: DomainQualityDimensions = {
    sourceReliability: SOURCE_RELIABILITY_BY_CLASSIFICATION.OFFICIAL_PENDING_VALIDATION,
    geographyCoverage: Number(mandalCoveragePct.toFixed(2)),
    missingDataScore: 70, // Missing individual G.O. mandal lists
    validationPassRate: crosswalkMandals === OFFICIAL_AP_MANDAL_COUNT ? 100 : 85,
  };

  const gisDimensions: DomainQualityDimensions = {
    sourceReliability: SOURCE_RELIABILITY_BY_CLASSIFICATION.ILLUSTRATIVE,
    geographyCoverage: Number(distCoveragePct.toFixed(2)),
    missingDataScore: 25, // Synthetic 8-vertex rings; missing Survey of India polygons
    validationPassRate: 70,
  };

  const domainProvenance: IndicatorProvenanceSummary[] = [
    {
      domain: 'District Economic Accounts (GDDP, NDDP, PCI, GVA)',
      classification: 'ILLUSTRATIVE',
      geographyLevel: 'District-level (26 Districts)',
      referenceYear: '2024–25 (Baseline)',
      recordCount: districts.length,
      dimensions: econDimensions,
      qualityScore: computeWeightedDomainScore(econDimensions),
      notes: `${pciMismatchedCount}/26 PCI mismatches; uniform 0.90 NDDP/GDDP ratio; 2019–2024 back-casted.`,
    },
    {
      domain: 'Demographics & Workforce (Population, Literacy)',
      classification: 'ESTIMATED',
      geographyLevel: 'District-level (26 Districts)',
      referenceYear: '2011 Scale / Projected',
      recordCount: districts.length,
      dimensions: demoDimensions,
      qualityScore: computeWeightedDomainScore(demoDimensions),
      notes: `Aggregate ${totalPopLakhs} Lakhs (~2011 Census scale).`,
    },
    {
      domain: 'Historical Livestock Census (Cattle & Buffalo)',
      classification: 'ILLUSTRATIVE',
      geographyLevel: 'Original 13-District Geography',
      referenceYear: '2007 vs 2019',
      recordCount: livestock13.length,
      dimensions: livestockDimensions,
      qualityScore: computeWeightedDomainScore(livestockDimensions),
      notes: `Preserves 13-district geography; 2019 total (${livestock2019ReportedTotal.toLocaleString('en-IN')}) diverges from DAHD state total (${OFFICIAL_DAHD_2019_TOTAL.toLocaleString('en-IN')}).`,
    },
    {
      domain: '13-to-26 District & Mandal Crosswalk',
      classification: 'OFFICIAL_PENDING_VALIDATION',
      geographyLevel: 'Mandal-to-District Crosswalk',
      referenceYear: '2022–25 (G.O.Ms.No. 165–192)',
      recordCount: crosswalk.length,
      dimensions: crosswalkDimensions,
      qualityScore: computeWeightedDomainScore(crosswalkDimensions),
      notes: `Sums to ${crosswalkMandals} mandals vs official ${OFFICIAL_AP_MANDAL_COUNT}.`,
    },
    {
      domain: 'District GeoJSON Polygons & Infrastructure Hubs',
      classification: 'ILLUSTRATIVE',
      geographyLevel: '26 Polygons + 9 Hubs',
      referenceYear: '2025',
      recordCount: districts.length,
      dimensions: gisDimensions,
      qualityScore: computeWeightedDomainScore(gisDimensions),
      notes: 'Synthetic 8-vertex rings around centroids; runtime .geojson upload supported.',
    },
  ];

  const overallScore = Number(
    (
      domainProvenance.reduce((s, d) => s + d.qualityScore, 0) / domainProvenance.length
    ).toFixed(2)
  );

  return {
    generatedAtUtc: new Date().toISOString(),
    isOfficialCertification: false,
    weights: QUALITY_SCORE_WEIGHTS,
    overallScore,
    totalDistricts: districts.length,
    totalMandalsReported,
    officialMandalsCount: OFFICIAL_AP_MANDAL_COUNT,
    pciMatchedCount,
    pciMismatchedCount,
    livestock2019ReportedTotal,
    livestock2019OfficialTotal: OFFICIAL_DAHD_2019_TOTAL,
    missingOfficialDatasetsCount,
    findings,
    pciReconciliation,
    domainProvenance,
  };
}
