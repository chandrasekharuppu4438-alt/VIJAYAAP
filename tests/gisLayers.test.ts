import { describe, expect, it } from 'vitest';
import { GIS_LAYER_REGISTRY } from '../src/gis/gisLayers';
import { defaultGisLayerService, GisLayerRegistryService } from '../src/gis/gisLayerService';

describe('Phase 3 Stage 4 — Centralized GIS Layer Registry & Service', () => {
  it('enforces unique layer IDs and covers all 17 required GIS categories', () => {
    const ids = new Set(GIS_LAYER_REGISTRY.map((l) => l.id));
    expect(ids.size).toBe(GIS_LAYER_REGISTRY.length);
    expect(GIS_LAYER_REGISTRY.length).toBe(17);
  });

  it('throws on duplicate layer IDs in service constructor', () => {
    expect(
      () => new GisLayerRegistryService([GIS_LAYER_REGISTRY[0], GIS_LAYER_REGISTRY[0]])
    ).toThrow(/Duplicate GIS layer id/);
  });

  it('filters by category, administrative level, provenance, and availability', () => {
    expect(defaultGisLayerService.filterByCategory('ports')).toHaveLength(1);
    expect(defaultGisLayerService.filterByAdministrativeLevel('mandal')).toHaveLength(2);
    expect(defaultGisLayerService.filterByProvenance('OFFICIAL_VERIFIED')).toHaveLength(0);
    expect(defaultGisLayerService.filterByProvenance('ILLUSTRATIVE').length).toBeGreaterThanOrEqual(5);

    const summary = defaultGisLayerService.getAvailabilitySummary();
    expect(summary.totalRegistered).toBe(17);
    expect(summary.metadataRegistered).toBe(17);
    expect(summary.geometryAvailableCount).toBe(10);
    expect(summary.availableCount).toBe(10);
    expect(summary.pendingValidationCount).toBe(1);
    expect(summary.missingCount).toBe(6);
  });

  it('never classifies synthetic district polygons as official and keeps mandal polygons MISSING', () => {
    const distLayer = defaultGisLayerService.getLayerById('layer-admin-districts-26');
    expect(distLayer?.dataClassification).toBe('ILLUSTRATIVE');
    expect(distLayer?.availabilityStatus).toBe('available');

    const mandalLayer = defaultGisLayerService.getLayerById('layer-admin-mandals-679');
    expect(mandalLayer?.dataClassification).toBe('MISSING');
    expect(mandalLayer?.availabilityStatus).toBe('missing');
    expect(mandalLayer?.geometryAvailable).toBe(false);

    // Missing layers are incompatible for map overlay rendering
    const mandalCompat = defaultGisLayerService.validateLayerCompatibility('layer-admin-mandals-679');
    expect(mandalCompat.compatible).toBe(false);

    const distCompat = defaultGisLayerService.validateLayerCompatibility('layer-admin-districts-26');
    expect(distCompat.compatible).toBe(true);
  });
});
