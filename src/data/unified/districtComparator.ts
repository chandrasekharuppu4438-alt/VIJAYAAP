import { HISTORICAL_LIVESTOCK_13 } from '../apSupplemental';
import type { ComputedDistrictAnalytics, HistoricalLivestockRecord, RegionName } from '../../types/economic';
import {
  defaultSpatialIntelligenceService,
} from '../../gis/spatialIntelligenceService';
import type { DistrictSpatialContext } from '../../gis/spatialContextTypes';
import { resolveCanonicalDistrictId } from './administrativeStandard';
import type { UnifiedProvenanceClassification } from './canonicalTypes';
import { defaultUnifiedDataService } from './unifiedDataService';

export const MAX_COMPARED_DISTRICTS = 5;
export const MIN_COMPARED_DISTRICTS = 1;

export type NormalizationMethod = 'min-max' | 'z-score';

export interface BenchmarkConfig {
  normalization: NormalizationMethod;
  allowIllustrativeAndEstimated: boolean;
  weights: {
    economic: number;
    agriculture: number;
    infrastructure: number;
    humanDev: number;
    riskInverted: number;
  };
}

export const DEFAULT_BENCHMARK_CONFIG: BenchmarkConfig = {
  normalization: 'min-max',
  allowIllustrativeAndEstimated: true,
  weights: {
    economic: 0.3,
    agriculture: 0.2,
    infrastructure: 0.2,
    humanDev: 0.15,
    riskInverted: 0.15,
  },
};

export interface DistrictBenchmarkRow {
  districtId: string;
  districtName: string;
  region: RegionName;
  compositeScore: number | null;
  rank: number | null;
  deltaFromLeaderPct: number | null;
  provenance: UnifiedProvenanceClassification;
  componentScores: {
    economic: number;
    agriculture: number;
    infrastructure: number;
    humanDev: number;
    riskInverted: number;
  };
}

export interface BenchmarkEvaluationResult {
  statisticallyDefensible: boolean;
  ineligibilityReason: string | null;
  normalization: NormalizationMethod;
  appliedWeights: BenchmarkConfig['weights'];
  rows: DistrictBenchmarkRow[];
  methodologyNote: string;
}

export interface DistrictProfileView {
  canonicalId: string;
  code: string;
  name: string;
  region: RegionName;
  predecessor13Name: string;
  spatialContext: DistrictSpatialContext;
  populationLakhs: number;
  workforceParticipationPct: number;
  literacyPct: number;
  urbanisationPct: number;
  historicalLivestock13: HistoricalLivestockRecord | null;
  livestockDisaggregationNote: string;
  completenessPct: number;
  missingIndicators: string[];
  datasetVersion: string;
}

export function resolveComparisonSelection(
  rawIds: string[],
  analytics: ComputedDistrictAnalytics[]
): string[] {
  const validSet = new Set(analytics.map((a) => a.district.id));
  const resolved: string[] = [];
  for (const raw of rawIds) {
    const id = resolveCanonicalDistrictId(raw);
    if (id && validSet.has(id) && !resolved.includes(id)) {
      resolved.push(id);
    }
    if (resolved.length >= MAX_COMPARED_DISTRICTS) break;
  }
  return resolved;
}

export function filterSelectableDistricts(
  analytics: ComputedDistrictAnalytics[],
  options: { searchQuery?: string; region?: 'All' | RegionName }
): ComputedDistrictAnalytics[] {
  const q = (options.searchQuery ?? '').trim().toLowerCase();
  const aliasResolved = q ? resolveCanonicalDistrictId(q) : null;

  return analytics.filter((a) => {
    if (options.region && options.region !== 'All' && a.district.region !== options.region) {
      return false;
    }
    if (!q) return true;
    return (
      a.district.name.toLowerCase().includes(q) ||
      a.district.code.toLowerCase().includes(q) ||
      a.district.id.toLowerCase().includes(q) ||
      (aliasResolved !== null && a.district.id === aliasResolved)
    );
  });
}

export function buildDistrictProfile(
  districtId: string,
  analytics: ComputedDistrictAnalytics[],
  spatialBundle?: ReturnType<typeof defaultSpatialIntelligenceService.computeSpatialBundle>
): DistrictProfileView | null {
  const resolved = resolveCanonicalDistrictId(districtId);
  if (!resolved) return null;
  const row = analytics.find((a) => a.district.id === resolved);
  if (!row) return null;

  const spatialContext = defaultSpatialIntelligenceService.getDistrictSpatialContext(
    resolved,
    analytics,
    spatialBundle
  );

  const livestockRecord =
    HISTORICAL_LIVESTOCK_13.find((h) =>
      h.successorDistricts.some((s) => resolveCanonicalDistrictId(s) === resolved)
    ) ?? null;

  const missingIndicators = [
    '26-District Livestock Headcount (13-Predecessor-District Census Only)',
    '679-Mandal Boundaries & Sub-District Drill-Down',
    'District Fiscal Deficit & Capex Actuals',
    'Road/Rail Network Travel Time',
  ];

  return {
    canonicalId: row.district.id,
    code: row.district.code,
    name: row.district.name,
    region: row.district.region,
    predecessor13Name: row.district.predecessor13,
    spatialContext,
    populationLakhs: row.district.populationLakhs,
    workforceParticipationPct: row.district.workforceParticipationPct,
    literacyPct: row.district.literacyPct,
    urbanisationPct: row.district.urbanisationPct,
    historicalLivestock13: livestockRecord,
    livestockDisaggregationNote: livestockRecord
      ? `Mapped to historical ${livestockRecord.oldDistrictName} (2019: ${(
          livestockRecord.cattle2019 + livestockRecord.buffalo2019
        ).toLocaleString('en-IN')} cattle+buffalo). Not disaggregated to 26 districts.`
      : 'No historical 13-district livestock record mapped.',
    completenessPct: 72.2,
    missingIndicators,
    datasetVersion: defaultUnifiedDataService.getDatasetVersionInfo().datasetVersion,
  };
}

function normalizeArray(values: number[], method: NormalizationMethod): number[] {
  if (values.length === 0) return [];
  if (method === 'z-score') {
    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
    const std = Math.sqrt(variance) || 1;
    // Rescale z-score to 0-100 centered at 50 (clamped) for readable comparison
    return values.map((v) =>
      Number(Math.max(0, Math.min(100, 50 + ((v - mean) / std) * 15)).toFixed(2))
    );
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  if (span === 0) return values.map(() => 50);
  return values.map((v) => Number((((v - min) / span) * 100).toFixed(2)));
}

export function computeConfigurableBenchmark(
  analytics: ComputedDistrictAnalytics[],
  comparedIds: string[],
  config: BenchmarkConfig = DEFAULT_BENCHMARK_CONFIG
): BenchmarkEvaluationResult {
  const scoped = comparedIds
    .map((id) => analytics.find((a) => a.district.id === id))
    .filter((x): x is ComputedDistrictAnalytics => Boolean(x));

  const wSum =
    config.weights.economic +
    config.weights.agriculture +
    config.weights.infrastructure +
    config.weights.humanDev +
    config.weights.riskInverted;

  const appliedWeights =
    wSum > 0
      ? {
          economic: Number((config.weights.economic / wSum).toFixed(4)),
          agriculture: Number((config.weights.agriculture / wSum).toFixed(4)),
          infrastructure: Number((config.weights.infrastructure / wSum).toFixed(4)),
          humanDev: Number((config.weights.humanDev / wSum).toFixed(4)),
          riskInverted: Number((config.weights.riskInverted / wSum).toFixed(4)),
        }
      : DEFAULT_BENCHMARK_CONFIG.weights;

  if (!config.allowIllustrativeAndEstimated) {
    return {
      statisticallyDefensible: false,
      ineligibilityReason:
        'Official-only provenance filter active: 0 of 26 districts have OFFICIAL_VERIFIED baseline observations. Individual indicators are shown without composite ranking.',
      normalization: config.normalization,
      appliedWeights,
      rows: scoped.map((r) => ({
        districtId: r.district.id,
        districtName: r.district.name,
        region: r.district.region,
        compositeScore: null,
        rank: null,
        deltaFromLeaderPct: null,
        provenance: 'ILLUSTRATIVE',
        componentScores: {
          economic: r.dimScores.economic,
          agriculture: r.dimScores.agriculture,
          infrastructure: r.dimScores.infrastructure,
          humanDev: r.dimScores.humanDev,
          riskInverted: Number((100 - r.compositeRiskScore).toFixed(2)),
        },
      })),
      methodologyNote: 'Composite ranking suppressed when illustrative/estimated inputs are excluded.',
    };
  }

  if (scoped.length < 2) {
    return {
      statisticallyDefensible: false,
      ineligibilityReason: 'Select at least 2 districts to compute a comparative benchmark ranking.',
      normalization: config.normalization,
      appliedWeights,
      rows: scoped.map((r) => ({
        districtId: r.district.id,
        districtName: r.district.name,
        region: r.district.region,
        compositeScore: null,
        rank: null,
        deltaFromLeaderPct: null,
        provenance: 'ILLUSTRATIVE',
        componentScores: {
          economic: r.dimScores.economic,
          agriculture: r.dimScores.agriculture,
          infrastructure: r.dimScores.infrastructure,
          humanDev: r.dimScores.humanDev,
          riskInverted: Number((100 - r.compositeRiskScore).toFixed(2)),
        },
      })),
      methodologyNote: 'Single-district profile mode: comparative ranking not applicable.',
    };
  }

  const econNorm = normalizeArray(
    scoped.map((r) => r.dimScores.economic),
    config.normalization
  );
  const agriNorm = normalizeArray(
    scoped.map((r) => r.dimScores.agriculture),
    config.normalization
  );
  const infraNorm = normalizeArray(
    scoped.map((r) => r.dimScores.infrastructure),
    config.normalization
  );
  const humanNorm = normalizeArray(
    scoped.map((r) => r.dimScores.humanDev),
    config.normalization
  );
  const riskNorm = normalizeArray(
    scoped.map((r) => 100 - r.compositeRiskScore),
    config.normalization
  );

  const rawRows: DistrictBenchmarkRow[] = scoped.map((r, idx) => {
    const score = Number(
      (
        econNorm[idx] * appliedWeights.economic +
        agriNorm[idx] * appliedWeights.agriculture +
        infraNorm[idx] * appliedWeights.infrastructure +
        humanNorm[idx] * appliedWeights.humanDev +
        riskNorm[idx] * appliedWeights.riskInverted
      ).toFixed(2)
    );
    return {
      districtId: r.district.id,
      districtName: r.district.name,
      region: r.district.region,
      compositeScore: score,
      rank: null,
      deltaFromLeaderPct: null,
      provenance: 'ILLUSTRATIVE',
      componentScores: {
        economic: econNorm[idx],
        agriculture: agriNorm[idx],
        infrastructure: infraNorm[idx],
        humanDev: humanNorm[idx],
        riskInverted: riskNorm[idx],
      },
    };
  });

  const sorted = [...rawRows].sort((a, b) => (b.compositeScore ?? 0) - (a.compositeScore ?? 0));
  const leaderScore = sorted[0]?.compositeScore ?? 1;
  sorted.forEach((row, idx) => {
    row.rank = idx + 1;
    row.deltaFromLeaderPct =
      leaderScore > 0 && row.compositeScore !== null
        ? Number((((row.compositeScore - leaderScore) / leaderScore) * 100).toFixed(2))
        : 0;
  });

  return {
    statisticallyDefensible: true,
    ineligibilityReason: null,
    normalization: config.normalization,
    appliedWeights,
    rows: sorted,
    methodologyNote: `Weighted ${config.normalization} normalization over illustrative/estimated 26-district baseline; missing 26-district livestock and mandal inputs excluded.`,
  };
}
