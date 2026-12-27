import type { Feature, Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { AP_DISTRICT_GEO } from '../src/data/apGeoJson';
import type { GisDatasetProvenance } from '../src/gis/gisTypes';
import {
  buildContiguitySpatialWeights,
  buildDistanceSpatialWeights,
} from '../src/gis/spatialWeights';
import type { SpatialPointInput } from '../src/gis/spatialStatsTypes';

const FIXTURE_POINTS: SpatialPointInput[] = [
  { id: 'u1', lat: 16.5, lng: 80.5 },
  { id: 'u2', lat: 16.6, lng: 80.6 }, // ~15 km from u1
  { id: 'u3', lat: 17.7, lng: 83.2 }, // ~300 km from u1
  { id: 'u4', lat: 17.8, lng: 83.3 }, // ~15 km from u3
];

const ADJACENT_SQUARES: Feature<Polygon>[] = [
  {
    type: 'Feature',
    id: 'sq-1',
    properties: { name: 'West' },
    geometry: {
      type: 'Polygon',
      coordinates: [[[80, 16], [81, 16], [81, 17], [80, 17], [80, 16]]],
    },
  },
  {
    type: 'Feature',
    id: 'sq-2',
    properties: { name: 'East' },
    geometry: {
      type: 'Polygon',
      coordinates: [[[81, 16], [82, 16], [82, 17], [81, 17], [81, 16]]],
    },
  },
];

const OFFICIAL_PROVENANCE: GisDatasetProvenance = {
  datasetId: 'TEST-OFFICIAL',
  datasetName: 'Test Official Polygons',
  sourceAuthority: 'Survey of India',
  sourceUrl: 'https://surveyofindia.gov.in',
  acquisitionDate: '2026-12-27',
  coordinateReferenceSystem: 'EPSG:4326',
  geographicLevel: 'district',
  featureCount: 2,
  sha256: 'a'.repeat(64),
  verificationStatus: 'OFFICIAL_VERIFIED',
  license: 'Govt Open Data',
  limitations: 'Test fixture',
};

describe('Phase 3 Stage 5 — Spatial Weights Engine', () => {
  it('constructs KNN, distance-band, and inverse-distance weights with row standardization', () => {
    const knn = buildDistanceSpatialWeights(FIXTURE_POINTS, {
      method: 'knn',
      k: 1,
      rowStandardize: true,
    });
    expect(knn.n).toBe(4);
    expect(knn.s0).toBeCloseTo(4, 6);
    expect(knn.weights[0][1]).toBe(1);
    expect(knn.weights[2][3]).toBe(1);
    expect(knn.isConnected).toBe(false);
    expect(knn.connectedComponents).toHaveLength(2);

    const inv = buildDistanceSpatialWeights(FIXTURE_POINTS, {
      method: 'inverse-distance',
      inversePower: 2,
      rowStandardize: true,
    });
    expect(inv.isConnected).toBe(true);
    expect(inv.s0).toBeCloseTo(4, 6);
    expect(inv.distanceNote).toContain('Geodesic Haversine');
  });

  it('detects islands and disconnected graphs under tight distance-band thresholds', () => {
    const ptsWithIsland: SpatialPointInput[] = [
      ...FIXTURE_POINTS,
      { id: 'island-1', lat: 13.0, lng: 77.5 },
    ];
    const band = buildDistanceSpatialWeights(ptsWithIsland, {
      method: 'distance-band',
      distanceThresholdKm: 40,
      rowStandardize: true,
    });
    expect(band.islands).toContain('island-1');
    expect(band.isConnected).toBe(false);
    expect(band.warnings.some((w) => w.includes('Isolated spatial units'))).toBe(true);
  });

  it('rejects duplicate or invalid identifiers and invalid coordinates', () => {
    expect(() =>
      buildDistanceSpatialWeights(
        [
          { id: 'dup', lat: 16.5, lng: 80.5 },
          { id: 'dup', lat: 16.6, lng: 80.6 },
        ],
        { method: 'knn', k: 1 }
      )
    ).toThrow(/Duplicate spatial unit identifier/);

    expect(() =>
      buildDistanceSpatialWeights([{ id: 'bad', lat: 99, lng: 80 }], { method: 'knn', k: 1 })
    ).toThrow(/Invalid WGS84 coordinates/);
  });

  it('rejects illustrative geometry for authoritative contiguity weights and accepts verified geometry', () => {
    expect(() =>
      buildContiguitySpatialWeights(ADJACENT_SQUARES, {
        provenance: { ...OFFICIAL_PROVENANCE, verificationStatus: 'ILLUSTRATIVE' },
      })
    ).toThrow(/Authoritative contiguity weights require verified/);

    const w = buildContiguitySpatialWeights(ADJACENT_SQUARES, {
      provenance: OFFICIAL_PROVENANCE,
      rowStandardize: true,
    });
    expect(w.weights[0][1]).toBe(1);
    expect(w.weights[1][0]).toBe(1);
    expect(w.isConnected).toBe(true);
  });

  it('builds 26-district weights cleanly and supports 679-unit computational feasibility', () => {
    const distPts: SpatialPointInput[] = AP_DISTRICTS.map((d) => ({
      id: d.id,
      lat: AP_DISTRICT_GEO[d.id].latLng[0],
      lng: AP_DISTRICT_GEO[d.id].latLng[1],
    }));
    const w26 = buildDistanceSpatialWeights(distPts, { method: 'knn', k: 4, rowStandardize: true });
    expect(w26.n).toBe(26);
    expect(w26.islands).toHaveLength(0);

    // 679-mandal synthetic grid feasibility benchmark
    const pts679: SpatialPointInput[] = Array.from({ length: 679 }, (_, i) => ({
      id: `m-${i}`,
      lat: 13.0 + (i % 30) * 0.18,
      lng: 77.0 + Math.floor(i / 30) * 0.25,
    }));
    const t0 = performance.now();
    const w679 = buildDistanceSpatialWeights(pts679, { method: 'knn', k: 5, rowStandardize: true });
    const elapsedMs = performance.now() - t0;
    expect(w679.n).toBe(679);
    expect(elapsedMs).toBeLessThan(2000);
  });
});
