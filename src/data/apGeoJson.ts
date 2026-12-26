import type { Feature, FeatureCollection, Polygon } from 'geojson';
import type { ComputedDistrictAnalytics } from '../types/economic';

export interface DistrictGeoMeta {
  id: string;
  /** WGS84 [latitude, longitude] centroid of district headquarters / geographic core */
  latLng: [number, number];
  /** Simplified EPSG:4326 [longitude, latitude] outer ring approximating district boundary */
  ring: Array<[number, number]>;
}

/**
 * Helper to generate a realistic faceted district boundary polygon in EPSG:4326 ([lng, lat])
 * around a district's true geographic centroid using directional radii (in degrees).
 * Users can override these simplified boundaries at runtime by uploading an official
 * Survey of India / AP Revenue Department 26-district .geojson file in the GIS toolbar.
 */
function buildFacetedRing(
  lat: number,
  lng: number,
  latRadius: number,
  lngRadius: number,
  tiltDeg = 0
): Array<[number, number]> {
  const angles = [0, 42, 88, 136, 182, 226, 272, 318];
  const jitter = [1.02, 0.92, 1.05, 0.89, 1.01, 0.94, 1.04, 0.91];
  const tiltRad = (tiltDeg * Math.PI) / 180;
  const ring: Array<[number, number]> = angles.map((deg, idx) => {
    const rad = (deg * Math.PI) / 180;
    const x0 = Math.cos(rad) * lngRadius * jitter[idx];
    const y0 = Math.sin(rad) * latRadius * jitter[idx];
    const xr = x0 * Math.cos(tiltRad) - y0 * Math.sin(tiltRad);
    const yr = x0 * Math.sin(tiltRad) + y0 * Math.cos(tiltRad);
    return [Number((lng + xr).toFixed(4)), Number((lat + yr).toFixed(4))];
  });
  ring.push(ring[0]);
  return ring;
}

/**
 * WGS84 (EPSG:4326) geographic coordinates for all 26 Andhra Pradesh districts.
 */
export const AP_DISTRICT_GEO: Record<string, DistrictGeoMeta> = {
  // NORTH ANDHRA
  srikakulam: {
    id: 'srikakulam',
    latLng: [18.42, 84.02],
    ring: buildFacetedRing(18.42, 84.02, 0.34, 0.38, 25),
  },
  'parvathipuram-manyam': {
    id: 'parvathipuram-manyam',
    latLng: [18.78, 83.44],
    ring: buildFacetedRing(18.78, 83.44, 0.31, 0.33, 12),
  },
  vizianagaram: {
    id: 'vizianagaram',
    latLng: [18.14, 83.41],
    ring: buildFacetedRing(18.14, 83.41, 0.32, 0.31, -8),
  },
  visakhapatnam: {
    id: 'visakhapatnam',
    latLng: [17.74, 83.28],
    ring: buildFacetedRing(17.74, 83.28, 0.18, 0.21, 22),
  },
  anakapalli: {
    id: 'anakapalli',
    latLng: [17.64, 82.92],
    ring: buildFacetedRing(17.64, 82.92, 0.32, 0.31, 18),
  },
  'alluri-sitharama-raju': {
    id: 'alluri-sitharama-raju',
    latLng: [18.02, 82.42],
    ring: buildFacetedRing(18.02, 82.42, 0.56, 0.52, 20),
  },

  // COASTAL ANDHRA
  kakinada: {
    id: 'kakinada',
    latLng: [17.08, 82.26],
    ring: buildFacetedRing(17.08, 82.26, 0.29, 0.28, 15),
  },
  'east-godavari': {
    id: 'east-godavari',
    latLng: [17.04, 81.77],
    ring: buildFacetedRing(17.04, 81.77, 0.27, 0.26, -6),
  },
  konaseema: {
    id: 'konaseema',
    latLng: [16.59, 82.01],
    ring: buildFacetedRing(16.59, 82.01, 0.24, 0.26, 10),
  },
  'west-godavari': {
    id: 'west-godavari',
    latLng: [16.58, 81.52],
    ring: buildFacetedRing(16.58, 81.52, 0.24, 0.25, 5),
  },
  eluru: {
    id: 'eluru',
    latLng: [16.84, 81.14],
    ring: buildFacetedRing(16.84, 81.14, 0.39, 0.38, -12),
  },
  krishna: {
    id: 'krishna',
    latLng: [16.21, 81.07],
    ring: buildFacetedRing(16.21, 81.07, 0.30, 0.29, 10),
  },
  ntr: {
    id: 'ntr',
    latLng: [16.64, 80.58],
    ring: buildFacetedRing(16.64, 80.58, 0.29, 0.28, -14),
  },
  guntur: {
    id: 'guntur',
    latLng: [16.32, 80.44],
    ring: buildFacetedRing(16.32, 80.44, 0.24, 0.25, 4),
  },
  palnadu: {
    id: 'palnadu',
    latLng: [16.29, 79.88],
    ring: buildFacetedRing(16.29, 79.88, 0.42, 0.43, -10),
  },
  bapatla: {
    id: 'bapatla',
    latLng: [15.92, 80.42],
    ring: buildFacetedRing(15.92, 80.42, 0.29, 0.31, 18),
  },
  prakasam: {
    id: 'prakasam',
    latLng: [15.56, 79.58],
    ring: buildFacetedRing(15.56, 79.58, 0.54, 0.58, 8),
  },
  nellore: {
    id: 'nellore',
    latLng: [14.52, 79.88],
    ring: buildFacetedRing(14.52, 79.88, 0.49, 0.45, -8),
  },

  // RAYALASEEMA
  kurnool: {
    id: 'kurnool',
    latLng: [15.72, 77.78],
    ring: buildFacetedRing(15.72, 77.78, 0.44, 0.48, 6),
  },
  nandyal: {
    id: 'nandyal',
    latLng: [15.49, 78.56],
    ring: buildFacetedRing(15.49, 78.56, 0.48, 0.46, -6),
  },
  ananthapuramu: {
    id: 'ananthapuramu',
    latLng: [14.74, 77.52],
    ring: buildFacetedRing(14.74, 77.52, 0.48, 0.50, 10),
  },
  'sri-sathya-sai': {
    id: 'sri-sathya-sai',
    latLng: [14.12, 77.76],
    ring: buildFacetedRing(14.12, 77.76, 0.45, 0.48, -12),
  },
  'ysr-kadapa': {
    id: 'ysr-kadapa',
    latLng: [14.56, 78.76],
    ring: buildFacetedRing(14.56, 78.76, 0.49, 0.50, 4),
  },
  annamayya: {
    id: 'annamayya',
    latLng: [14.01, 78.76],
    ring: buildFacetedRing(14.01, 78.76, 0.42, 0.44, -8),
  },
  chittoor: {
    id: 'chittoor',
    latLng: [13.24, 78.92],
    ring: buildFacetedRing(13.24, 78.92, 0.39, 0.45, 14),
  },
  tirupati: {
    id: 'tirupati',
    latLng: [13.68, 79.62],
    ring: buildFacetedRing(13.68, 79.62, 0.44, 0.44, -10),
  },
};

/**
 * Exact WGS84 (EPSG:4326) [latitude, longitude] coordinates for the 9 major AP infrastructure nodes.
 */
export const AP_HUB_LATLNG: Record<string, [number, number]> = {
  'port-vsp': [17.6868, 83.2985],
  'port-kkd': [16.9688, 82.275],
  'port-mpt': [16.1536, 81.1869],
  'port-kpcl': [14.253, 80.1235],
  'sez-sricity': [13.5535, 80.002],
  'sez-orvakal': [15.691, 78.181],
  'sez-kopparthy': [14.5105, 78.7385],
  'air-vja': [16.5304, 80.7968],
  'air-tpt': [13.6325, 79.5433],
};

/**
 * True geodesic Haversine great-circle distance in kilometers on WGS84 mean Earth radius (6,371.0088 km).
 */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371.0088;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export interface DistrictGeoProperties {
  districtId: string;
  name: string;
  code: string;
  region: string;
}

/**
 * Builds a standard RFC 7946 EPSG:4326 FeatureCollection for the 26 AP districts.
 */
export function buildDistrictFeatureCollection(
  analytics: ComputedDistrictAnalytics[]
): FeatureCollection<Polygon, DistrictGeoProperties> {
  const features: Array<Feature<Polygon, DistrictGeoProperties>> = [];
  for (const item of analytics) {
    const geo = AP_DISTRICT_GEO[item.district.id];
    if (!geo) continue;
    features.push({
      type: 'Feature',
      properties: {
        districtId: item.district.id,
        name: item.district.name,
        code: item.district.code,
        region: item.district.region,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [geo.ring],
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}
