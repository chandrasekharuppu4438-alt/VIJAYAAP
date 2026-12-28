import type { Feature, FeatureCollection, MultiPolygon, Point, Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';
import {
  assertSupportedCrs,
  epsg3857To4326,
  epsg4326To3857,
  WEB_MERCATOR_RADIUS_M,
} from '../src/gis/coordinateUtils';
import { validateGeoJson } from '../src/gis/geoJsonValidator';
import { simplifyGeometry } from '../src/gis/geometrySimplifier';
import { GisEngine, validateBaselineDistrictGeoDataset } from '../src/gis/gisEngine';
import {
  computeCollectionBbox,
  computeFeatureBbox,
  computePolygonArea,
  createGeodesicPointBuffer,
  haversineDistance,
  isBboxWithinAndhraPradesh,
  pointInPolygonGeometry,
  spatialJoinPointsToPolygons,
} from '../src/gis/spatialOperations';

const SQUARE_POLY: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [80.0, 16.0],
      [81.0, 16.0],
      [81.0, 17.0],
      [80.0, 17.0],
      [80.0, 16.0],
    ],
  ],
};

const HOLED_POLY: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [80.0, 16.0],
      [81.0, 16.0],
      [81.0, 17.0],
      [80.0, 17.0],
      [80.0, 16.0],
    ],
    [
      [80.25, 16.25],
      [80.75, 16.25],
      [80.75, 16.75],
      [80.25, 16.75],
      [80.25, 16.25],
    ],
  ],
};

describe('Phase 3 Stage 3 — Geospatial Validation & Geometry Engine', () => {
  it('1. validates a valid GeoJSON FeatureCollection', () => {
    const fc: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'dist-1',
          properties: { name: 'Guntur' },
          geometry: SQUARE_POLY,
        },
      ],
    };
    const res = validateGeoJson(fc, 'EPSG:4326');
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
    expect(res.featureCount).toBe(1);
    expect(res.geometryCount).toBe(1);
    expect(res.invalidFeatureCount).toBe(0);
    expect(res.crs).toBe('EPSG:4326');
  });

  it('2. rejects invalid coordinate ranges and non-finite coordinates', () => {
    const badFc: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'bad-coord',
          properties: {},
          geometry: { type: 'Point', coordinates: [195.2, 95.1] },
        },
        {
          type: 'Feature',
          id: 'nan-coord',
          properties: {},
          geometry: { type: 'Point', coordinates: [Number.NaN, 16.5] },
        },
      ],
    };
    const res = validateGeoJson(badFc, 'EPSG:4326');
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.code === 'COORDINATE_OUT_OF_RANGE')).toBe(true);
    expect(res.errors.some((e) => e.code === 'NON_FINITE_COORDINATE')).toBe(true);
  });

  it('3. rejects open polygon rings and rings with fewer than 4 vertices', () => {
    const openPoly: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [80.0, 16.0],
          [81.0, 16.0],
          [81.0, 17.0],
          [80.0, 17.0],
        ],
      ],
    };
    const res = validateGeoJson(openPoly);
    expect(res.valid).toBe(false);
    expect(res.errors[0].code).toBe('OPEN_POLYGON_RING');

    const smallPoly: Polygon = {
      type: 'Polygon',
      coordinates: [[[80, 16], [81, 16], [80, 16]]],
    };
    const resSmall = validateGeoJson(smallPoly);
    expect(resSmall.valid).toBe(false);
    expect(resSmall.errors[0].code).toBe('RING_TOO_FEW_VERTICES');
  });

  it('4. detects self-intersecting (bowtie) polygons', () => {
    const bowtie: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [80.0, 16.0],
          [81.0, 17.0],
          [81.0, 16.0],
          [80.0, 17.0],
          [80.0, 16.0],
        ],
      ],
    };
    const res = validateGeoJson(bowtie);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.code === 'SELF_INTERSECTING_POLYGON')).toBe(true);
  });

  it('5. rejects invalid MultiPolygon and unsupported CRS', () => {
    const badMulti: MultiPolygon = {
      type: 'MultiPolygon',
      coordinates: [],
    };
    const res = validateGeoJson(badMulti);
    expect(res.valid).toBe(false);
    expect(res.errors[0].code).toBe('EMPTY_MULTIPOLYGON');
    expect(() => assertSupportedCrs('EPSG:32644')).toThrow(/Unsupported Coordinate Reference System/);
  });

  it('6. detects duplicate feature IDs', () => {
    const dupFc: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', id: 'dup-1', properties: {}, geometry: { type: 'Point', coordinates: [80.5, 16.5] } },
        { type: 'Feature', id: 'dup-1', properties: {}, geometry: { type: 'Point', coordinates: [83.2, 17.7] } },
      ],
    };
    const res = validateGeoJson(dupFc);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.code === 'DUPLICATE_FEATURE_ID')).toBe(true);
  });

  it('7 & 8. converts EPSG:4326 <-> EPSG:3857 accurately in both directions', () => {
    const [x0, y0] = epsg4326To3857(0, 0);
    expect(x0).toBeCloseTo(0, 6);
    expect(y0).toBeCloseTo(0, 6);

    const [x180] = epsg4326To3857(180, 0);
    expect(x180).toBeCloseTo(Math.PI * WEB_MERCATOR_RADIUS_M, 4);

    // Round-trip Visakhapatnam [83.2985, 17.6868]
    const [x, y] = epsg4326To3857(83.2985, 17.6868);
    const [lngBack, latBack] = epsg3857To4326(x, y);
    expect(lngBack).toBeCloseTo(83.2985, 6);
    expect(latBack).toBeCloseTo(17.6868, 6);
  });

  it('9. computes Haversine distances in km and metres against known reference cases', () => {
    // 1° of latitude ~ 111.195 km
    const oneDegLat = haversineDistance(16.0, 80.0, 17.0, 80.0);
    expect(oneDegLat.kilometres).toBeGreaterThan(110.5);
    expect(oneDegLat.kilometres).toBeLessThan(111.5);
    expect(oneDegLat.metres).toBeCloseTo(oneDegLat.kilometres * 1000, 3);
  });

  it('10, 11 & 14. evaluates point-in-polygon, interior holes, and boundary points', () => {
    expect(pointInPolygonGeometry(80.5, 16.5, SQUARE_POLY)).toBe('inside');
    expect(pointInPolygonGeometry(79.5, 16.5, SQUARE_POLY)).toBe('outside');
    expect(pointInPolygonGeometry(80.0, 16.5, SQUARE_POLY)).toBe('boundary');

    // Hole interior must be outside; annulus between outer and hole must be inside
    expect(pointInPolygonGeometry(80.5, 16.5, HOLED_POLY)).toBe('outside');
    expect(pointInPolygonGeometry(80.1, 16.1, HOLED_POLY)).toBe('inside');
    expect(pointInPolygonGeometry(80.25, 16.5, HOLED_POLY)).toBe('boundary');
  });

  it('12. computes spherical polygon area and subtracts hole area', () => {
    const fullArea = computePolygonArea(SQUARE_POLY);
    const holedArea = computePolygonArea(HOLED_POLY);
    // 1° x 1° near 16.5°N is ~11,800 km²
    expect(fullArea.squareKilometres).toBeGreaterThan(11_400);
    expect(fullArea.squareKilometres).toBeLessThan(12_200);
    expect(holedArea.squareKilometres).toBeLessThan(fullArea.squareKilometres);
    expect(holedArea.squareKilometres).toBeCloseTo(fullArea.squareKilometres * 0.75, -2);
  });

  it('13. computes feature and collection bounding boxes and AP spatial extent', () => {
    const feat: Feature = { type: 'Feature', properties: {}, geometry: SQUARE_POLY };
    const bbox = computeFeatureBbox(feat);
    expect(bbox).toEqual({ minLng: 80.0, minLat: 16.0, maxLng: 81.0, maxLat: 17.0 });
    expect(isBboxWithinAndhraPradesh(bbox)).toBe(true);

    const collBbox = computeCollectionBbox({ type: 'FeatureCollection', features: [feat] });
    expect(collBbox).toEqual(bbox);

    const buffer = createGeodesicPointBuffer(83.2985, 17.6868, 25, 24);
    expect(validateGeoJson(buffer).valid).toBe(true);

    const joins = spatialJoinPointsToPolygons(
      [
        { type: 'Feature', id: 'pt-in', properties: {}, geometry: { type: 'Point', coordinates: [80.5, 16.5] } } as Feature<Point>,
        { type: 'Feature', id: 'pt-bnd', properties: {}, geometry: { type: 'Point', coordinates: [80.0, 16.5] } } as Feature<Point>,
        { type: 'Feature', id: 'pt-out', properties: {}, geometry: { type: 'Point', coordinates: [75.0, 16.5] } } as Feature<Point>,
      ],
      [{ type: 'Feature', id: 'poly-1', properties: { name: 'TestDist' }, geometry: SQUARE_POLY }]
    );
    expect(joins.map((j) => j.containment)).toEqual(['inside', 'boundary', 'outside']);
  });

  it('15, 16, 17 & 20. simplifies geometry non-mutatingly, preserves ring closure, and rejects invalid output', () => {
    // 24-vertex geodesic buffer simplified with 500m tolerance
    const circle = createGeodesicPointBuffer(83.2985, 17.6868, 30, 36);
    const snapshot = JSON.stringify(circle);
    const simplified = simplifyGeometry(circle, 500, 'metres');

    expect(JSON.stringify(circle)).toBe(snapshot); // No mutation of original input
    expect(simplified.accepted).toBe(true);
    expect(simplified.simplified).not.toBeNull();
    expect(simplified.simplifiedVertexCount).toBeLessThan(simplified.originalVertexCount);
    expect(simplified.reductionPct).toBeGreaterThan(0);

    const ring = simplified.simplified!.coordinates[0];
    expect(ring[0]).toEqual(ring[ring.length - 1]); // Ring closure preserved

    // Simplifying an already-invalid bowtie polygon must reject
    const bowtie: Polygon = {
      type: 'Polygon',
      coordinates: [[[80, 16], [81, 17], [81, 16], [80, 17], [80, 16]]],
    };
    const rejected = simplifyGeometry(bowtie, 0.001, 'degrees');
    expect(rejected.accepted).toBe(false);
    expect(rejected.simplified).toBeNull();
  });

  it('18 & 19. validates baseline 26-district dataset provenance as ILLUSTRATIVE (never OFFICIAL_VERIFIED)', () => {
    const { featureCollection, validation, provenance } = validateBaselineDistrictGeoDataset();
    expect(featureCollection.features).toHaveLength(26);
    expect(validation.valid).toBe(true);
    expect(provenance.verificationStatus).toBe('ILLUSTRATIVE');
    expect(provenance.coordinateReferenceSystem).toBe('EPSG:4326');
    expect(provenance.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(GisEngine.isBboxWithinAndhraPradesh(computeCollectionBbox(featureCollection))).toBe(true);
  });
});
