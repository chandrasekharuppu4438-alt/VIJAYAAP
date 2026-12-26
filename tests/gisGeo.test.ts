import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS, AP_INFRASTRUCTURE_NODES } from '../src/data/apDistricts';
import {
  AP_DISTRICT_GEO,
  AP_HUB_LATLNG,
  buildDistrictFeatureCollection,
  haversineKm,
} from '../src/data/apGeoJson';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';

describe('EPSG:4326 GIS Data & Haversine Geodesic Calculations', () => {
  it('provides WGS84 coordinates and closed EPSG:4326 rings for all 26 AP districts', () => {
    expect(Object.keys(AP_DISTRICT_GEO)).toHaveLength(26);
    for (const d of AP_DISTRICTS) {
      const geo = AP_DISTRICT_GEO[d.id];
      expect(geo, `Missing EPSG:4326 geometry for ${d.id}`).toBeDefined();
      const [lat, lng] = geo.latLng;
      // Andhra Pradesh geographic bounding box (~12.6°N–19.2°N, 76.7°E–84.8°E)
      expect(lat).toBeGreaterThanOrEqual(12.5);
      expect(lat).toBeLessThanOrEqual(19.3);
      expect(lng).toBeGreaterThanOrEqual(76.7);
      expect(lng).toBeLessThanOrEqual(84.8);

      // Ring must be closed ([lng, lat])
      expect(geo.ring.length).toBeGreaterThanOrEqual(4);
      expect(geo.ring[0]).toEqual(geo.ring[geo.ring.length - 1]);
    }
  });

  it('provides exact WGS84 coordinates for all 9 AP infrastructure hubs', () => {
    for (const hub of AP_INFRASTRUCTURE_NODES) {
      const coords = AP_HUB_LATLNG[hub.id];
      expect(coords, `Missing WGS84 coords for hub ${hub.id}`).toBeDefined();
      expect(coords[0]).toBeGreaterThanOrEqual(12.5);
      expect(coords[0]).toBeLessThanOrEqual(19.3);
      expect(coords[1]).toBeGreaterThanOrEqual(76.7);
      expect(coords[1]).toBeLessThanOrEqual(84.8);
    }
  });

  it('computes accurate Haversine great-circle distances in km', () => {
    expect(haversineKm(17.6868, 83.2985, 17.6868, 83.2985)).toBeCloseTo(0, 5);
    // Visakhapatnam Port to Vijayawada Airport is ~295–305 km geodesic
    const vspToVja = haversineKm(17.6868, 83.2985, 16.5304, 80.7968);
    expect(vspToVja).toBeGreaterThan(280);
    expect(vspToVja).toBeLessThan(315);
  });

  it('builds a valid 26-feature RFC 7946 FeatureCollection', () => {
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    const fc = buildDistrictFeatureCollection(analytics);
    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features).toHaveLength(26);
    expect(fc.features.every((f) => f.geometry.type === 'Polygon')).toBe(true);
  });
});
