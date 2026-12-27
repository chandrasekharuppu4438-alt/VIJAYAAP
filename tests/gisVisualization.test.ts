import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  buildDistrictGisCsv,
  buildSpatialStatsCsv,
  buildThematicLegendStops,
  getDistrictFillColorForMode,
  GI_STAR_COLORS,
  LISA_CLUSTER_COLORS,
  THEMATIC_INDICATORS,
} from '../src/gis/thematicMapping';
import type { GisSpatialStatsResponse } from '../src/services/gisApi';

describe('Phase 3 Stage 10 — Advanced GIS Visualization & Thematic Spatial Analytics', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('exposes all 9 selectable economic & spatial indicators with units and provenance', () => {
    const keys = Object.keys(THEMATIC_INDICATORS);
    expect(keys).toEqual([
      'dei',
      'gddp',
      'nddp',
      'pci',
      'agriculture',
      'livestock',
      'accessibility',
      'investment',
      'risk',
    ]);
    for (const meta of Object.values(THEMATIC_INDICATORS)) {
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.unit.length).toBeGreaterThan(0);
      expect(meta.source.length).toBeGreaterThan(0);
    }
  });

  it('does not fabricate 26-district livestock values and produces unavailable legend stop', () => {
    const livestock = THEMATIC_INDICATORS.livestock;
    expect(livestock.availableAt26DistrictLevel).toBe(false);
    expect(livestock.provenance).toBe('MISSING');
    expect(livestock.extractor(analytics[0])).toBeNull();

    const stops = buildThematicLegendStops('choropleth', livestock, 0, 100);
    expect(stops).toHaveLength(1);
    expect(stops[0].color).toBe('#cbd5e1');
  });

  it('supports temporal filtering for GDDP without silent interpolation on non-historical metrics', () => {
    const gddp = THEMATIC_INDICATORS.gddp;
    expect(gddp.supportsHistoricalSeries).toBe(true);
    const val2024 = gddp.extractor(analytics[0], '2024-25');
    const val2020 = gddp.extractor(analytics[0], '2020-21');
    expect(val2024).not.toBeNull();
    expect(val2020).not.toBeNull();
    expect(THEMATIC_INDICATORS.pci.supportsHistoricalSeries).toBe(false);
  });

  it('generates color-blind safe LISA and Getis-Ord Gi* legends and district fills', () => {
    const lisaStops = buildThematicLegendStops('lisa-clusters', THEMATIC_INDICATORS.dei, 0, 100);
    expect(lisaStops.map((s) => s.color)).toEqual(Object.values(LISA_CLUSTER_COLORS));

    const giStops = buildThematicLegendStops('getis-ord-hotspots', THEMATIC_INDICATORS.dei, 0, 100);
    expect(giStops.map((s) => s.color)).toEqual(Object.values(GI_STAR_COLORS));

    const mockStats: GisSpatialStatsResponse = {
      success: true,
      indicator: 'dei',
      weightingMethod: 'knn',
      provenance: { classification: 'ILLUSTRATIVE', referenceYear: '2024-25', note: 'test' },
      weightsSummary: {
        n: 26,
        s0: 26,
        islands: [],
        connectedComponents: 1,
        isConnected: true,
        distanceNote: 'Haversine',
      },
      globalMoran: null,
      lisa: {
        eligible: true,
        permutations: 499,
        alpha: 0.05,
        seed: 2026,
        multipleTestingMethod: 'benjamini-hochberg',
        clusterCounts: { HH: 1, LL: 0, HL: 0, LH: 0, NS: 0 },
        limitations: [],
        diagnostics: {
          observationCount: 26,
          missingValueCount: 0,
          duplicateIdCount: 0,
          isConstantVariable: false,
          weightMatrixValid: true,
          invalidRowSumCount: 0,
          islands: [],
          connectedComponentCount: 1,
          isGraphConnected: true,
          sampleMean: 50,
          sampleVariance: 100,
          sampleStd: 10,
          minValue: 20,
          maxValue: 80,
          eligible: true,
          failureReasons: [],
        },
        units: [
          {
            id: 'visakhapatnam',
            value: 80,
            zValue: 1.5,
            spatialLag: 1.2,
            localI: 1.8,
            pseudoPValue: 0.002,
            bhAdjustedPValue: 0.01,
            significant: true,
            clusterType: 'HH',
          },
        ],
      },
      giStar: {
        eligible: true,
        permutations: 499,
        alpha: 0.05,
        seed: 2026,
        multipleTestingMethod: 'benjamini-hochberg',
        hotspotCount: 1,
        coldspotCount: 0,
        nonSignificantCount: 0,
        assumptions: 'Gi*',
        limitations: [],
        diagnostics: {
          observationCount: 26,
          missingValueCount: 0,
          duplicateIdCount: 0,
          isConstantVariable: false,
          weightMatrixValid: true,
          invalidRowSumCount: 0,
          islands: [],
          connectedComponentCount: 1,
          isGraphConnected: true,
          sampleMean: 50,
          sampleVariance: 100,
          sampleStd: 10,
          minValue: 20,
          maxValue: 80,
          eligible: true,
          failureReasons: [],
        },
        units: [
          {
            id: 'visakhapatnam',
            value: 80,
            localSum: 200,
            giStarZScore: 2.8,
            pseudoPValue: 0.004,
            bhAdjustedPValue: 0.02,
            significant: true,
            hotspotType: 'Hotspot',
            selfWeight: 1,
          },
        ],
      },
    };

    const lisaColor = getDistrictFillColorForMode(
      'visakhapatnam',
      analytics[0],
      'lisa-clusters',
      THEMATIC_INDICATORS.dei,
      '2024-25',
      0,
      100,
      mockStats,
      null
    );
    expect(lisaColor).toBe(LISA_CLUSTER_COLORS.HH);

    const giColor = getDistrictFillColorForMode(
      'visakhapatnam',
      analytics[0],
      'getis-ord-hotspots',
      THEMATIC_INDICATORS.dei,
      '2024-25',
      0,
      100,
      mockStats,
      null
    );
    expect(giColor).toBe(GI_STAR_COLORS.Hotspot);

    const statsCsv = buildSpatialStatsCsv(mockStats);
    expect(statsCsv).toContain('visakhapatnam,dei,knn,1.8000,HH');
  });

  it('generates formula-sanitized district CSV exports without inventing missing livestock rows', () => {
    const csv = buildDistrictGisCsv(analytics, THEMATIC_INDICATORS.livestock, '2024-25');
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(27); // header + 26 districts
    expect(lines[1]).toContain('UNAVAILABLE');
  });
});
