import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS, AP_INFRASTRUCTURE_NODES } from '../src/data/apDistricts';
import {
  AP_POLICIES,
  DATA_SOURCE_REGISTRY,
  DISTRICT_CROSSWALK,
  HISTORICAL_LIVESTOCK_13,
  INVESTMENT_SECTORS,
} from '../src/data/apSupplemental';

describe('Andhra Pradesh Dataset & Provenance Integrity', () => {
  it('contains all 26 unique current districts across the 3 valid regions', () => {
    expect(AP_DISTRICTS).toHaveLength(26);
    const ids = new Set(AP_DISTRICTS.map((d) => d.id));
    const codes = new Set(AP_DISTRICTS.map((d) => d.code));
    expect(ids.size).toBe(26);
    expect(codes.size).toBe(26);

    const validRegions = new Set(['North Andhra', 'Coastal Andhra', 'Rayalaseema']);
    for (const d of AP_DISTRICTS) {
      expect(validRegions.has(d.region)).toBe(true);
      expect(d.areaSqKm).toBeGreaterThan(0);
      expect(d.populationLakhs).toBeGreaterThan(0);
      expect(d.gddpCurrentCr).toBeGreaterThan(0);
      expect(d.nddpCurrentCr).toBeLessThanOrEqual(d.gddpCurrentCr);
    }
  });

  it('maintains 100% sectoral GVA share sum across all 26 districts', () => {
    for (const d of AP_DISTRICTS) {
      const shareSum = Number(
        (d.agricultureSharePct + d.industrySharePct + d.servicesSharePct).toFixed(1)
      );
      expect(shareSum).toBe(100);
    }
  });

  it('has a 100% symmetric spatial adjacency graph with zero invalid references or self-loops', () => {
    const map = new Map(AP_DISTRICTS.map((d) => [d.id, d]));
    let directedEdges = 0;

    for (const d of AP_DISTRICTS) {
      expect(d.neighbors.length).toBeGreaterThan(0);
      for (const nbrId of d.neighbors) {
        expect(nbrId).not.toBe(d.id);
        const nbr = map.get(nbrId);
        expect(nbr).toBeDefined();
        expect(nbr!.neighbors).toContain(d.id);
        directedEdges += 1;
      }
    }

    expect(directedEdges % 2).toBe(0);
    expect(directedEdges / 2).toBe(53);
  });

  it('maps all infrastructure nodes and default investment projects to valid district IDs', () => {
    const validIds = new Set(AP_DISTRICTS.map((d) => d.id));
    for (const node of AP_INFRASTRUCTURE_NODES) {
      expect(validIds.has(node.districtId)).toBe(true);
    }
    for (const sector of INVESTMENT_SECTORS) {
      expect(validIds.has(sector.defaultProject.districtId)).toBe(true);
      const w = sector.weights;
      const wSum = Number(
        (w.economic + w.agriculture + w.industrial + w.infrastructure + w.marketAccess + w.humanDev).toFixed(2)
      );
      expect(wSum).toBe(1);
    }
  });

  it('preserves 13 original historical livestock districts and honest provenance flags', () => {
    expect(HISTORICAL_LIVESTOCK_13).toHaveLength(13);
    expect(DISTRICT_CROSSWALK).toHaveLength(13);
    expect(AP_POLICIES.length).toBeGreaterThanOrEqual(6);

    for (const row of HISTORICAL_LIVESTOCK_13) {
      expect(row.areaSqKm).toBeGreaterThan(0);
      expect(row.cattle2007).toBeGreaterThan(0);
      expect(row.cattle2019).toBeGreaterThan(0);
      expect(row.buffalo2007).toBeGreaterThan(0);
      expect(row.buffalo2019).toBeGreaterThan(0);
    }

    // Ensure Phase 2 provenance honesty: do not mark unverified baselines as PUBLISHED or Verified Official
    for (const cw of DISTRICT_CROSSWALK) {
      expect(cw.verificationStatus).toBe('Pending Gazette Verification');
    }
    for (const ds of DATA_SOURCE_REGISTRY) {
      expect(['ILLUSTRATIVE_BASELINE', 'PENDING_INGESTION']).toContain(ds.status);
    }
  });
});
