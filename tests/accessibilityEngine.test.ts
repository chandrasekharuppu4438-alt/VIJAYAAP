import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import {
  computeDistrictAccessibilityReport,
  extractBaselineInfrastructureFacilities,
  normalizeDistanceToScore,
} from '../src/gis/accessibilityEngine';
import { SpatialNetworkGraph } from '../src/gis/networkGraph';
import {
  computeHaversineServiceArea,
  computeNetworkServiceArea,
} from '../src/gis/serviceAreas';
import { haversineDistance } from '../src/gis/spatialOperations';

describe('Phase 3 Stage 6 — Infrastructure Accessibility & Service-Area Engine', () => {
  it('verifies Haversine proximity and baseline infrastructure extraction', () => {
    const facilities = extractBaselineInfrastructureFacilities();
    expect(facilities).toHaveLength(9);
    expect(facilities.every((f) => f.classification === 'ESTIMATED')).toBe(true);

    // Visakhapatnam Port to Kakinada Port ~ 125-145 km
    const vsp = facilities.find((f) => f.id === 'port-vsp')!;
    const kkd = facilities.find((f) => f.id === 'port-kkd')!;
    const dist = haversineDistance(vsp.lat, vsp.lng, kkd.lat, kkd.lng).kilometres;
    expect(dist).toBeGreaterThan(120);
    expect(dist).toBeLessThan(150);
  });

  it('computes deterministic 26-district accessibility rankings with missing-data disclosures', () => {
    const r1 = computeDistrictAccessibilityReport(AP_DISTRICTS);
    const r2 = computeDistrictAccessibilityReport(AP_DISTRICTS);

    expect(r1.distanceMethod).toBe('straight-line-haversine');
    expect(r1.diagnostics.networkRoutingAvailable).toBe(false);
    expect(r1.diagnostics.travelTimeAvailable).toBe(false);
    expect(r1.diagnostics.missingCategories).toContain('market-yards');
    expect(r1.diagnostics.missingCategories).toContain('livestock-facilities');
    expect(r1.districts).toHaveLength(26);
    expect(r1.districts.every((d) => d.scoreStatus === 'provisional')).toBe(true);
    expect(r1.districts.map((d) => d.accessibilityIndex)).toEqual(
      r2.districts.map((d) => d.accessibilityIndex)
    );

    // Empty facilities -> unavailable (never fabricates rankings)
    const emptyReport = computeDistrictAccessibilityReport(AP_DISTRICTS, []);
    expect(emptyReport.districts.every((d) => d.scoreStatus === 'unavailable')).toBe(true);
    expect(emptyReport.districts.every((d) => d.accessibilityIndex === null)).toBe(true);
  });

  it('distinguishes network-distance from straight-line distance and computes service-area thresholds', () => {
    const facilities = extractBaselineInfrastructureFacilities();
    const haversineArea = computeHaversineServiceArea(
      [
        { id: 'visakhapatnam', lat: 17.74, lng: 83.28 },
        { id: 'anantapur', lat: 14.68, lng: 77.6 },
      ],
      facilities,
      50
    );
    expect(haversineArea.coveredLocations).toBe(1);
    expect(haversineArea.coveragePct).toBe(50);
    expect(haversineArea.coveredLocationIds).toEqual(['visakhapatnam']);

    // Network graph where road route is longer than straight-line (100 km vs ~50 km)
    const graph = new SpatialNetworkGraph(
      [
        { id: 'n-orig', lat: 17.74, lng: 83.28 },
        { id: 'n-mid', lat: 17.9, lng: 83.1 },
        { id: 'n-port', lat: 17.68, lng: 83.3 },
      ],
      [
        { id: 'r1', sourceId: 'n-orig', targetId: 'n-mid', lengthKm: 55, roadOrRailClass: 'highway' },
        { id: 'r2', sourceId: 'n-mid', targetId: 'n-port', lengthKm: 45, roadOrRailClass: 'highway' },
      ]
    );
    const netArea = computeNetworkServiceArea(
      [{ id: 'visakhapatnam', lat: 17.74, lng: 83.28, networkNodeId: 'n-orig' }],
      ['n-port'],
      graph,
      80
    );
    expect(netArea.method).toBe('network-shortest-path');
    expect(netArea.coveredLocations).toBe(0); // 100 km > 80 km threshold

    const netArea120 = computeNetworkServiceArea(
      [{ id: 'visakhapatnam', lat: 17.74, lng: 83.28, networkNodeId: 'n-orig' }],
      ['n-port'],
      graph,
      120
    );
    expect(netArea120.coveredLocations).toBe(1);
  });

  it('normalizes distances and scales to 679-unit benchmarks cleanly', () => {
    expect(normalizeDistanceToScore(0, 250)).toBe(100);
    expect(normalizeDistanceToScore(125, 250)).toBe(50);
    expect(normalizeDistanceToScore(300, 250)).toBe(0);

    const synthetic679 = Array.from({ length: 679 }, (_, i) => ({
      ...AP_DISTRICTS[i % 26],
      id: AP_DISTRICTS[i % 26].id,
      name: `Unit ${i}`,
    }));
    const t0 = performance.now();
    const report679 = computeDistrictAccessibilityReport(synthetic679);
    const elapsedMs = performance.now() - t0;
    expect(report679.districts).toHaveLength(679);
    expect(elapsedMs).toBeLessThan(1500);
  });
});
