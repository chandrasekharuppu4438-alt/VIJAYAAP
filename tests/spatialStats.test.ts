import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { AP_DISTRICT_GEO } from '../src/data/apGeoJson';
import {
  benjaminiHochbergAdjust,
  computePseudoPValue,
} from '../src/gis/spatialSignificance';
import {
  computeGetisOrdGiStar,
  computeGlobalMoransI,
  computeLocalMoransI,
  extractDistrictIndicatorSeries,
} from '../src/gis/spatialStats';
import { buildDistanceSpatialWeights } from '../src/gis/spatialWeights';
import type { SpatialPointInput } from '../src/gis/spatialStatsTypes';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';

// 10-unit spatial fixture: 5 high units in north cluster, 5 low units in south cluster
const CLUSTER_POINTS: SpatialPointInput[] = [
  { id: 'n1', lat: 18.0, lng: 83.0 },
  { id: 'n2', lat: 18.08, lng: 83.08 },
  { id: 'n3', lat: 18.04, lng: 83.12 },
  { id: 'n4', lat: 18.1, lng: 83.02 },
  { id: 'n5', lat: 18.02, lng: 83.05 },
  { id: 's1', lat: 14.0, lng: 78.0 },
  { id: 's2', lat: 14.08, lng: 78.08 },
  { id: 's3', lat: 14.04, lng: 78.12 },
  { id: 's4', lat: 14.1, lng: 78.02 },
  { id: 's5', lat: 14.02, lng: 78.05 },
];
const CLUSTER_IDS = CLUSTER_POINTS.map((p) => p.id);
const CLUSTER_VALUES = [90, 92, 88, 91, 89, 10, 12, 8, 11, 9];

describe('Phase 3 Stage 5 — Spatial Statistics Engine', () => {
  it('computes Global Moran I, expected null E[I] = -1/(n-1), variance, and deterministic permutation p-value', () => {
    const w = buildDistanceSpatialWeights(CLUSTER_POINTS, {
      method: 'distance-band',
      distanceThresholdKm: 40,
      rowStandardize: true,
    });

    const r1 = computeGlobalMoransI(CLUSTER_IDS, CLUSTER_VALUES, w, { permutations: 199, seed: 42 });
    const r2 = computeGlobalMoransI(CLUSTER_IDS, CLUSTER_VALUES, w, { permutations: 199, seed: 42 });

    expect(r1.eligible).toBe(true);
    expect(r1.moransI).toBeGreaterThan(0.8);
    expect(r1.expectedI).toBeCloseTo(-1 / 9, 6);
    expect(r1.zScore).toBeGreaterThan(1.5);
    expect(r1.pseudoPValue).toBeGreaterThan(0);
    expect(r1.pseudoPValue).toBeLessThanOrEqual(0.05);
    expect(r1.pseudoPValue).toBe(r2.pseudoPValue); // Deterministic seed
  });

  it('computes Local Moran (LISA) clusters and Getis-Ord Gi* hotspots/coldspots with self-weights', () => {
    const w = buildDistanceSpatialWeights(CLUSTER_POINTS, {
      method: 'distance-band',
      distanceThresholdKm: 40,
      rowStandardize: true,
    });

    const lisa = computeLocalMoransI(CLUSTER_IDS, CLUSTER_VALUES, w, {
      permutations: 199,
      seed: 42,
      alpha: 0.1,
      useMultipleTestingCorrection: false,
    });
    expect(lisa.eligible).toBe(true);
    expect(lisa.units[0].localI).toBeGreaterThan(0);
    expect(lisa.units[0].clusterType).toBe('HH');
    expect(lisa.units[5].clusterType).toBe('LL');

    const giStar = computeGetisOrdGiStar(CLUSTER_IDS, CLUSTER_VALUES, w, {
      permutations: 199,
      seed: 42,
      alpha: 0.1,
      useMultipleTestingCorrection: false,
    });
    expect(giStar.eligible).toBe(true);
    expect(giStar.units[0].selfWeight).toBeGreaterThan(0);
    expect(giStar.units[0].giStarZScore).toBeGreaterThan(1.5);
    expect(giStar.units[0].hotspotType).toBe('Hotspot');
    expect(giStar.units[5].hotspotType).toBe('Coldspot');
  });

  it('implements pseudo p-value floor (never 0) and Benjamini-Hochberg FDR adjustment', () => {
    const pMin = computePseudoPValue(999, [1, 2, 3, 4], 'greater');
    expect(pMin).toBeCloseTo(1 / 5, 6); // (0 + 1) / (4 + 1)

    const adj = benjaminiHochbergAdjust([0.005, 0.02, 0.04, 0.5]);
    expect(adj[0]).toBeCloseTo(0.02, 6);
    expect(adj[1]).toBeCloseTo(0.04, 6);
    expect(adj[2]).toBeCloseTo(0.053333, 5);
    expect(adj[3]).toBe(0.5);
  });

  it('flags constant variables, missing values, duplicate IDs, and mismatched weights as ineligible', () => {
    const w = buildDistanceSpatialWeights(CLUSTER_POINTS, { method: 'knn', k: 2 });

    const constRes = computeGlobalMoransI(CLUSTER_IDS, [50, 50, 50, 50, 50, 50], w);
    expect(constRes.eligible).toBe(false);
    expect(constRes.diagnostics.isConstantVariable).toBe(true);

    const missingRes = computeGlobalMoransI(CLUSTER_IDS, [10, Number.NaN, 30, 40, 50, 60], w);
    expect(missingRes.eligible).toBe(false);
    expect(missingRes.diagnostics.missingValueCount).toBe(1);

    const dupIdsRes = computeGlobalMoransI(['n1', 'n1', 'n3', 's1', 's2', 's3'], CLUSTER_VALUES, w);
    expect(dupIdsRes.eligible).toBe(false);
    expect(dupIdsRes.diagnostics.duplicateIdCount).toBe(1);

    const badLenRes = computeGlobalMoransI(['n1', 'n2'], [10, 20], w);
    expect(badLenRes.eligible).toBe(false);
    expect(badLenRes.diagnostics.weightMatrixValid).toBe(false);
  });

  it('executes cleanly across all 26 AP districts with N=26 limitation disclosures', () => {
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    const series = extractDistrictIndicatorSeries(analytics, 'dei');
    expect(series.ids).toHaveLength(26);
    expect(series.provenanceNote).toContain('N=26');

    const w26 = buildDistanceSpatialWeights(series.points, {
      method: 'knn',
      k: 4,
      rowStandardize: true,
    });
    const moran = computeGlobalMoransI(series.ids, series.values, w26, { permutations: 199, seed: 2026 });
    const lisa = computeLocalMoransI(series.ids, series.values, w26, { permutations: 199, seed: 2026 });
    const gi = computeGetisOrdGiStar(series.ids, series.values, w26, { permutations: 199, seed: 2026 });

    expect(moran.eligible).toBe(true);
    expect(moran.limitations.some((l) => l.includes('N=26'))).toBe(true);
    expect(lisa.eligible).toBe(true);
    expect(lisa.units).toHaveLength(26);
    expect(gi.eligible).toBe(true);
    expect(gi.units).toHaveLength(26);
    expect(AP_DISTRICT_GEO['visakhapatnam']).toBeDefined();
  });
});
