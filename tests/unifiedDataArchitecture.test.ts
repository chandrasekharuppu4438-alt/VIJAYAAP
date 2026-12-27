import { describe, expect, it } from 'vitest';
import {
  CANONICAL_DISTRICTS_26,
  CANONICAL_HISTORICAL_DISTRICTS_13,
  CANONICAL_MANDALS_VERIFIED,
  CANONICAL_STATE_AP,
  MANDAL_BENCHMARK_DISCREPANCY,
  resolveCanonicalDistrictId,
} from '../src/data/unified/administrativeStandard';
import {
  assertPeriodsCompatible,
  assertUnitsCompatible,
  CANONICAL_INDICATOR_REGISTRY,
} from '../src/data/unified/indicatorRegistry';
import {
  assertNoOfficialPromotionWithoutVerification,
  CanonicalObservationSchema,
  preserveMissingValue,
} from '../src/data/unified/provenanceFramework';
import {
  UnifiedDataService,
  WORKSPACE_DATA_MIGRATION_MATRIX,
} from '../src/data/unified/unifiedDataService';

describe('Phase 4 Workstream B — Unified Data Architecture', () => {
  const service = new UnifiedDataService();

  it('validates canonical administrative identifiers, 13-to-26 crosswalk, and 680 vs 679 discrepancy', () => {
    expect(CANONICAL_STATE_AP.id).toBe('state-ap');
    expect(CANONICAL_DISTRICTS_26).toHaveLength(26);
    expect(CANONICAL_HISTORICAL_DISTRICTS_13).toHaveLength(13);
    expect(CANONICAL_MANDALS_VERIFIED).toHaveLength(0);
    expect(MANDAL_BENCHMARK_DISCREPANCY.officialGazetteCount).toBe(679);
    expect(MANDAL_BENCHMARK_DISCREPANCY.baselineSumCount).toBe(680);

    expect(resolveCanonicalDistrictId('vizag')).toBe('visakhapatnam');
    expect(resolveCanonicalDistrictId('SPSR Nellore')).toBe('nellore');
    expect(resolveCanonicalDistrictId('unknown-place')).toBeNull();
  });

  it('validates indicator registry uniqueness, unit compatibility, and period compatibility', () => {
    const ids = new Set(CANONICAL_INDICATOR_REGISTRY.map((i) => i.id));
    expect(ids.size).toBe(CANONICAL_INDICATOR_REGISTRY.length);

    expect(() => assertUnitsCompatible('IND-ECON-GDDP-CUR', 'IND-ECON-NDDP-CUR')).not.toThrow();
    expect(() => assertUnitsCompatible('IND-ECON-GDDP-CUR', 'IND-ECON-PCI')).toThrow(/Incompatible units/);
    expect(() => assertPeriodsCompatible('2024-25', '2024-25')).not.toThrow();
    expect(() => assertPeriodsCompatible('2024-25', '2023-24')).toThrow(/Incompatible reference periods/);
  });

  it('enforces Zod canonical schema, missing-value preservation, and provenance rules', () => {
    const missing = preserveMissingValue(null, 'OFFICIAL_VERIFIED');
    expect(missing.value).toBeNull();
    expect(missing.provenance).toBe('MISSING');

    const obs = service.getObservations({
      indicatorId: 'IND-ECON-GDDP-CUR',
      administrativeUnitId: 'vizag',
      referencePeriod: '2024-25',
    });
    expect(obs).toHaveLength(1);
    expect(obs[0].administrativeUnitId).toBe('visakhapatnam');
    expect(() => CanonicalObservationSchema.parse(obs[0])).not.toThrow();

    expect(() =>
      assertNoOfficialPromotionWithoutVerification({
        ...obs[0],
        provenanceClassification: 'OFFICIAL_VERIFIED',
        validationStatus: 'unverified',
      })
    ).toThrow(/Provenance violation/);

    expect(() =>
      assertNoOfficialPromotionWithoutVerification({
        ...obs[0],
        provenanceClassification: 'OFFICIAL_VERIFIED',
        validationStatus: 'validated',
        isBackcastedOrSimulated: true,
      })
    ).toThrow(/back-casted or simulated/);
  });

  it('keeps 26-district livestock explicitly MISSING while serving 13-district historical livestock', () => {
    const missing26 = service.getObservations({
      indicatorId: 'IND-LIVE-26-DISAGG',
    });
    expect(missing26).toHaveLength(26);
    expect(missing26.every((o) => o.value === null && o.provenanceClassification === 'MISSING')).toBe(
      true
    );

    const excluded = service.getObservations({
      indicatorId: 'IND-LIVE-26-DISAGG',
      excludeMissing: true,
    });
    expect(excluded).toHaveLength(0);

    const hist13 = service.getObservations({
      indicatorId: 'IND-LIVE-CATTLE-13',
      administrativeLevel: 'historical_district_13',
    });
    expect(hist13).toHaveLength(13);
  });

  it('supports provenance filtering, dataset versioning, API serialization, and 12-workspace matrix', () => {
    const estimatedOnly = service.getObservations({ provenance: ['ESTIMATED'] });
    expect(estimatedOnly.length).toBeGreaterThan(0);
    expect(estimatedOnly.every((o) => o.provenanceClassification === 'ESTIMATED')).toBe(true);

    const serialized = service.serializeApiResponse(estimatedOnly);
    expect(serialized.schemaVersion).toBe('1.0');
    expect(serialized.isOfficialGovernmentCertification).toBe(false);
    expect(serialized.count).toBe(estimatedOnly.length);

    expect(service.getDatasetVersionInfo().registeredIndicatorsCount).toBe(
      CANONICAL_INDICATOR_REGISTRY.length
    );
    expect(WORKSPACE_DATA_MIGRATION_MATRIX).toHaveLength(12);
  });
});
