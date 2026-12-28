import crypto from 'crypto';
import fs from 'fs';
import type { GeoPolygonMetrics, GeoValidationReport } from './types';

interface RawGeoFeature {
  type: 'Feature';
  properties: Record<string, unknown>;
  geometry: {
    type: 'Polygon' | 'MultiPolygon' | 'Point';
    coordinates: unknown;
  };
}

interface RawGeoCollection {
  type: 'FeatureCollection';
  crs?: { type?: string; properties?: { name?: string } };
  features: RawGeoFeature[];
}

export interface DissolvedGeoResult {
  report: GeoValidationReport;
  dissolvedCollection: {
    type: 'FeatureCollection';
    name: string;
    crs: { type: 'name'; properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } };
    features: Array<{
      type: 'Feature';
      properties: {
        districtId: string;
        districtName: string;
        lgdDistrictCode: number | null;
        sourceFeatureCount: number;
        computedAreaSqKm: number;
        centroidLngLat: [number, number];
        sourceId: string;
      };
      geometry: {
        type: 'Polygon' | 'MultiPolygon';
        coordinates: number[][][] | number[][][][];
      };
    }>;
  };
}

// Authoritative Andhra Pradesh geographic envelope (WGS84 EPSG:4326) with small coastal buffer
const AP_BOUNDS = {
  minLng: 76.5,
  maxLng: 85.0,
  minLat: 12.4,
  maxLat: 19.4,
};

const EARTH_RADIUS_KM = 6371.0088;

export function sha256File(filePath: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

export function sha256String(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

/**
 * Computes spherical excess area (km²) of a single GeoJSON ring in EPSG:4326 ([lng, lat]).
 * Uses standard Chamberlain & Duquette (2007) JPL spherical polygon area formula.
 */
export function computeRingAreaSqKm(ring: number[][]): number {
  if (ring.length < 4) return 0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let total = 0;
  const len = ring.length;
  for (let i = 0; i < len - 1; i++) {
    const p1 = ring[i];
    const p2 = ring[i + 1];
    const p3 = ring[(i + 2) % (len - 1)];
    if (!p1 || !p2 || !p3) continue;
    total += (toRad(p3[0]) - toRad(p1[0])) * Math.sin(toRad(p2[1]));
  }
  return Math.abs((total * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

export function computePolygonAreaSqKm(rings: number[][][]): number {
  if (!rings.length) return 0;
  const outer = computeRingAreaSqKm(rings[0]);
  const holes = rings.slice(1).reduce((acc, r) => acc + computeRingAreaSqKm(r), 0);
  return Math.max(0, outer - holes);
}

export function normalizeDistrictSlug(rawName: string): string {
  const cleaned = rawName
    .toLowerCase()
    .replace(/dr\.?\s*b\.?\s*r\.?\s*ambedkar\s*/g, '')
    .replace(/sri\s+potti\s+sriramulu\s*/g, '')
    .replace(/spsr\s*/g, '')
    .replace(/y\.?\s*s\.?\s*r\.?\s*/g, 'ysr ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const aliases: Record<string, string> = {
    anantapur: 'ananthapuramu',
    anantapuram: 'ananthapuramu',
    ananthapur: 'ananthapuramu',
    ananthapuramu: 'ananthapuramu',
    visakhapatanam: 'visakhapatnam',
    vishakhapatnam: 'visakhapatnam',
    visakhapatnam: 'visakhapatnam',
    'kona-seema': 'konaseema',
    konaseema: 'konaseema',
    'ntr-vijayawada': 'ntr',
    ntr: 'ntr',
    'sri-sathyasai': 'sri-sathya-sai',
    'sri-sathya-sai': 'sri-sathya-sai',
    'ysr': 'ysr-kadapa',
    'ysr-kadapa': 'ysr-kadapa',
    kadapa: 'ysr-kadapa',
    nellore: 'nellore',
    'nell': 'nellore',
    'alluri-sitharama-raju': 'alluri-sitharama-raju',
    'parvathipuram-manyam': 'parvathipuram-manyam',
    'east-godavari': 'east-godavari',
    'west-godavari': 'west-godavari',
    srikakulam: 'srikakulam',
    vizianagaram: 'vizianagaram',
    anakapalli: 'anakapalli',
    kakinada: 'kakinada',
    eluru: 'eluru',
    krishna: 'krishna',
    guntur: 'guntur',
    palnadu: 'palnadu',
    bapatla: 'bapatla',
    prakasam: 'prakasam',
    kurnool: 'kurnool',
    nandyal: 'nandyal',
    annamayya: 'annamayya',
    chittoor: 'chittoor',
    tirupati: 'tirupati',
    markapuram: 'markapuram',
    polavaram: 'polavaram',
  };
  return aliases[cleaned] ?? cleaned;
}

function inspectRings(polygons: number[][][][]): {
  vertexCount: number;
  ringClosed: boolean;
  coordsInApBounds: boolean;
  validMinVertices: boolean;
  bbox: [number, number, number, number];
  centroidLngLat: [number, number];
  areaSqKm: number;
} {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let vertexCount = 0;
  let ringClosed = true;
  let coordsInApBounds = true;
  let validMinVertices = true;
  let totalArea = 0;

  let weightedLng = 0;
  let weightedLat = 0;
  let weightSum = 0;

  for (const poly of polygons) {
    const polyArea = computePolygonAreaSqKm(poly);
    totalArea += polyArea;
    for (const ring of poly) {
      if (ring.length < 4) {
        validMinVertices = false;
      }
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (!first || !last || Math.abs(first[0] - last[0]) > 1e-6 || Math.abs(first[1] - last[1]) > 1e-6) {
        ringClosed = false;
      }
      let ringLngSum = 0;
      let ringLatSum = 0;
      for (const pt of ring) {
        vertexCount++;
        const [lng, lat] = pt;
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
          coordsInApBounds = false;
          continue;
        }
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (
          lng < AP_BOUNDS.minLng ||
          lng > AP_BOUNDS.maxLng ||
          lat < AP_BOUNDS.minLat ||
          lat > AP_BOUNDS.maxLat
        ) {
          coordsInApBounds = false;
        }
        ringLngSum += lng;
        ringLatSum += lat;
      }
      if (ring.length > 0 && polyArea > 0 && ring === poly[0]) {
        weightedLng += (ringLngSum / ring.length) * polyArea;
        weightedLat += (ringLatSum / ring.length) * polyArea;
        weightSum += polyArea;
      }
    }
  }

  const centroidLngLat: [number, number] =
    weightSum > 0
      ? [Number((weightedLng / weightSum).toFixed(5)), Number((weightedLat / weightSum).toFixed(5))]
      : [Number(((minLng + maxLng) / 2).toFixed(5)), Number(((minLat + maxLat) / 2).toFixed(5))];

  return {
    vertexCount,
    ringClosed,
    coordsInApBounds,
    validMinVertices,
    bbox: [
      Number(minLng.toFixed(6)),
      Number(minLat.toFixed(6)),
      Number(maxLng.toFixed(6)),
      Number(maxLat.toFixed(6)),
    ],
    centroidLngLat,
    areaSqKm: Number(totalArea.toFixed(2)),
  };
}

function detectCrsStatus(gj: RawGeoCollection): 'RFC7946_WGS84_EPSG4326' | 'EXPLICIT_EPSG4326' | 'INVALID_CRS' {
  if (!gj.crs) return 'RFC7946_WGS84_EPSG4326';
  const name = String(gj.crs.properties?.name ?? '');
  if (/4326|CRS84/i.test(name)) return 'EXPLICIT_EPSG4326';
  return 'INVALID_CRS';
}

/**
 * Validates and dissolves the official 26-district Andhra Pradesh GeoJSON
 * (converting multi-part island/exclave rows from 39 raw features into 26 canonical
 * district geometries linked to Ministry of Panchayati Raj LGD district codes).
 */
export function validateAndDissolveAp26Districts(
  rawFilePath: string,
  lgdCodeBySlug: Record<string, number>,
  canonicalNameBySlug: Record<string, string>,
  sourceId = 'CH6-GIS-01'
): DissolvedGeoResult {
  const rawText = fs.readFileSync(rawFilePath, 'utf8');
  const sha256 = sha256String(rawText);
  const gj = JSON.parse(rawText) as RawGeoCollection;
  const crsStatus = detectCrsStatus(gj);

  const grouped = new Map<
    string,
    {
      rawName: string;
      polygons: number[][][][];
      featureCount: number;
      reportedAreaSqKm: number | null;
    }
  >();

  for (const feat of gj.features) {
    const rawName = String(
      feat.properties.district_name ??
        feat.properties.NEW_DIST ??
        feat.properties.district ??
        feat.properties.dtname ??
        ''
    ).trim();
    const slug = normalizeDistrictSlug(rawName);
    const entry = grouped.get(slug) ?? {
      rawName,
      polygons: [],
      featureCount: 0,
      reportedAreaSqKm: null,
    };
    entry.featureCount += 1;
    const rawShapeArea = Number(String(feat.properties.Shape_Area ?? '').trim());
    if (Number.isFinite(rawShapeArea) && rawShapeArea > 1e6) {
      entry.reportedAreaSqKm = Number((rawShapeArea / 1e6).toFixed(2));
    }
    if (feat.geometry.type === 'Polygon') {
      entry.polygons.push(feat.geometry.coordinates as number[][][]);
    } else if (feat.geometry.type === 'MultiPolygon') {
      for (const poly of feat.geometry.coordinates as number[][][][]) {
        entry.polygons.push(poly);
      }
    }
    grouped.set(slug, entry);
  }

  const districts: GeoPolygonMetrics[] = [];
  const dissolvedFeatures: DissolvedGeoResult['dissolvedCollection']['features'] = [];
  const topologyNotes: string[] = [];

  let globalMinLng = Infinity;
  let globalMinLat = Infinity;
  let globalMaxLng = -Infinity;
  let globalMaxLat = -Infinity;
  let totalVertices = 0;
  let totalAreaSqKm = 0;
  let zeroAreaFeatures = 0;

  for (const [slug, group] of [...grouped.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const stats = inspectRings(group.polygons);
    const canonicalName = canonicalNameBySlug[slug] ?? group.rawName;
    const lgdCode = lgdCodeBySlug[slug] ?? null;

    if (group.featureCount > 1) {
      topologyNotes.push(
        `Dissolved ${group.featureCount} raw polygon features into 1 MultiPolygon for ${canonicalName} (LGD ${lgdCode ?? 'N/A'}).`
      );
    }
    if (stats.areaSqKm <= 0) zeroAreaFeatures++;

    globalMinLng = Math.min(globalMinLng, stats.bbox[0]);
    globalMinLat = Math.min(globalMinLat, stats.bbox[1]);
    globalMaxLng = Math.max(globalMaxLng, stats.bbox[2]);
    globalMaxLat = Math.max(globalMaxLat, stats.bbox[3]);
    totalVertices += stats.vertexCount;
    totalAreaSqKm += stats.areaSqKm;

    const geomType: 'Polygon' | 'MultiPolygon' = group.polygons.length === 1 ? 'Polygon' : 'MultiPolygon';

    districts.push({
      districtId: slug,
      districtName: canonicalName,
      lgdDistrictCode: lgdCode,
      sourceFeatureCount: group.featureCount,
      geometryType: geomType,
      vertexCount: stats.vertexCount,
      computedAreaSqKm: stats.areaSqKm,
      reportedAreaSqKm: group.reportedAreaSqKm,
      centroidLngLat: stats.centroidLngLat,
      bbox: stats.bbox,
      ringClosed: stats.ringClosed,
      coordsInApBounds: stats.coordsInApBounds,
      validMinimumVertices: stats.validMinVertices,
    });

    dissolvedFeatures.push({
      type: 'Feature',
      properties: {
        districtId: slug,
        districtName: canonicalName,
        lgdDistrictCode: lgdCode,
        sourceFeatureCount: group.featureCount,
        computedAreaSqKm: stats.areaSqKm,
        centroidLngLat: stats.centroidLngLat,
        sourceId,
      },
      geometry:
        geomType === 'Polygon'
          ? { type: 'Polygon', coordinates: group.polygons[0] }
          : { type: 'MultiPolygon', coordinates: group.polygons },
    });
  }

  const report: GeoValidationReport = {
    datasetName: 'Andhra Pradesh 26-District Official Boundaries (Dissolved EPSG:4326)',
    rawFilePath,
    sha256,
    crsStatus,
    rawFeatureCount: gj.features.length,
    dissolvedDistrictCount: districts.length,
    expectedDistrictCount: 26,
    coverageComplete: districts.length === 26,
    allRingsClosed: districts.every((d) => d.ringClosed),
    allCoordsWithinApBounds: districts.every((d) => d.coordsInApBounds),
    allMinimumVerticesValid: districts.every((d) => d.validMinimumVertices),
    zeroAreaFeatures,
    totalVertices,
    totalComputedAreaSqKm: Number(totalAreaSqKm.toFixed(2)),
    boundingBox: [
      Number(globalMinLng.toFixed(6)),
      Number(globalMinLat.toFixed(6)),
      Number(globalMaxLng.toFixed(6)),
      Number(globalMaxLat.toFixed(6)),
    ],
    topologyNotes,
    districts,
  };

  return {
    report,
    dissolvedCollection: {
      type: 'FeatureCollection',
      name: 'vijayaap_ch6_ap_26_districts_dissolved_epsg4326',
      crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } },
      features: dissolvedFeatures,
    },
  };
}

/**
 * Validates any GeoJSON polygon layer (e.g. 13 original districts, 670 mandal polygons,
 * or 28 post-2025 districts) without modifying or fabricating geometry.
 */
export function validateGenericBoundaryLayer(
  datasetName: string,
  rawFilePath: string,
  expectedCount: number,
  nameKeyCandidates: string[]
): Omit<GeoValidationReport, 'districts'> & { sampleNames: string[] } {
  const rawText = fs.readFileSync(rawFilePath, 'utf8');
  const sha256 = sha256String(rawText);
  const gj = JSON.parse(rawText) as RawGeoCollection;
  const crsStatus = detectCrsStatus(gj);

  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let totalVertices = 0;
  let totalAreaSqKm = 0;
  let allRingsClosed = true;
  let allCoordsWithinApBounds = true;
  let allMinimumVerticesValid = true;
  let zeroAreaFeatures = 0;
  const sampleNames: string[] = [];

  for (const feat of gj.features) {
    let label = '';
    for (const key of nameKeyCandidates) {
      if (feat.properties[key] !== undefined && feat.properties[key] !== null) {
        label = String(feat.properties[key]).trim();
        break;
      }
    }
    if (sampleNames.length < 15 && label) sampleNames.push(label);

    const polys: number[][][][] =
      feat.geometry.type === 'Polygon'
        ? [feat.geometry.coordinates as number[][][]]
        : feat.geometry.type === 'MultiPolygon'
          ? (feat.geometry.coordinates as number[][][][])
          : [];

    if (!polys.length) continue;
    const stats = inspectRings(polys);
    minLng = Math.min(minLng, stats.bbox[0]);
    minLat = Math.min(minLat, stats.bbox[1]);
    maxLng = Math.max(maxLng, stats.bbox[2]);
    maxLat = Math.max(maxLat, stats.bbox[3]);
    totalVertices += stats.vertexCount;
    totalAreaSqKm += stats.areaSqKm;
    if (!stats.ringClosed) allRingsClosed = false;
    if (!stats.coordsInApBounds) allCoordsWithinApBounds = false;
    if (!stats.validMinVertices) allMinimumVerticesValid = false;
    if (stats.areaSqKm <= 0) zeroAreaFeatures++;
  }

  return {
    datasetName,
    rawFilePath,
    sha256,
    crsStatus,
    rawFeatureCount: gj.features.length,
    dissolvedDistrictCount: gj.features.length,
    expectedDistrictCount: expectedCount,
    coverageComplete: gj.features.length === expectedCount,
    allRingsClosed,
    allCoordsWithinApBounds,
    allMinimumVerticesValid,
    zeroAreaFeatures,
    totalVertices,
    totalComputedAreaSqKm: Number(totalAreaSqKm.toFixed(2)),
    boundingBox: [
      Number(minLng.toFixed(6)),
      Number(minLat.toFixed(6)),
      Number(maxLng.toFixed(6)),
      Number(maxLat.toFixed(6)),
    ],
    topologyNotes:
      gj.features.length === expectedCount
        ? [`Feature count matches expected ${expectedCount} administrative units.`]
        : [
            `Feature count (${gj.features.length}) differs from reference count (${expectedCount}); difference preserved transparently without geometry fabrication.`,
          ],
    sampleNames,
  };
}
