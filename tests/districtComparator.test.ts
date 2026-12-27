import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  buildDistrictProfile,
  computeConfigurableBenchmark,
  DEFAULT_BENCHMARK_CONFIG,
  filterSelectableDistricts,
  MAX_COMPARED_DISTRICTS,
  resolveComparisonSelection,
} from '../src/data/unified/districtComparator';

describe('Phase 4 Workstream D — Advanced District Comparator', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('supports canonical IDs, alias resolution, and up to 5 districts', () => {
    expect(MAX_COMPARED_DISTRICTS).toBe(5);
    const resolved = resolveComparisonSelection(
      ['vizag', 'kadapa', 'ntr', 'tirupati', 'kakinada', 'guntur'],
      analytics
    );
    expect(resolved).toEqual(['visakhapatnam', 'ysr-kadapa', 'ntr', 'tirupati', 'kakinada']);
  });

  it('filters all 26 districts by search query, alias, and macro-region', () => {
    expect(filterSelectableDistricts(analytics, { region: 'All' })).toHaveLength(26);
    expect(filterSelectableDistricts(analytics, { searchQuery: 'vizag' })[0].district.id).toBe(
      'visakhapatnam'
    );
    const rayalaseema = filterSelectableDistricts(analytics, { region: 'Rayalaseema' });
    expect(rayalaseema.every((d) => d.district.region === 'Rayalaseema')).toBe(true);
  });

  it('builds district profiles with 13-district livestock crosswalk and explicit missing indicators', () => {
    const profile = buildDistrictProfile('visakhapatnam', analytics);
    expect(profile).not.toBeNull();
    expect(profile?.canonicalId).toBe('visakhapatnam');
    expect(profile?.historicalLivestock13?.oldDistrictName).toContain('Visakhapatnam');
    expect(profile?.missingIndicators.some((m) => m.includes('26-District Livestock'))).toBe(true);
  });

  it('evaluates configurable Min-Max and Z-Score benchmarks and blocks official-only ranking when ineligible', () => {
    const minMax = computeConfigurableBenchmark(
      analytics,
      ['visakhapatnam', 'tirupati', 'srikakulam'],
      { ...DEFAULT_BENCHMARK_CONFIG, normalization: 'min-max' }
    );
    expect(minMax.statisticallyDefensible).toBe(true);
    expect(minMax.rows).toHaveLength(3);
    expect(minMax.rows[0].rank).toBe(1);
    expect(minMax.rows[0].deltaFromLeaderPct).toBe(0);

    const zScore = computeConfigurableBenchmark(
      analytics,
      ['visakhapatnam', 'tirupati', 'srikakulam'],
      { ...DEFAULT_BENCHMARK_CONFIG, normalization: 'z-score' }
    );
    expect(zScore.statisticallyDefensible).toBe(true);

    const officialOnly = computeConfigurableBenchmark(
      analytics,
      ['visakhapatnam', 'tirupati'],
      { ...DEFAULT_BENCHMARK_CONFIG, allowIllustrativeAndEstimated: false }
    );
    expect(officialOnly.statisticallyDefensible).toBe(false);
    expect(officialOnly.rows.every((r) => r.compositeScore === null && r.rank === null)).toBe(true);
  });
});
