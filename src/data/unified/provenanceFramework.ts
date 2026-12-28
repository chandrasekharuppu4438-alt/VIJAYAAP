import { z } from 'zod';
import type {
  CanonicalObservation,
  UnifiedProvenanceClassification,
} from './canonicalTypes';

export const UnifiedProvenanceSchema = z.enum([
  'OFFICIAL_VERIFIED',
  'OFFICIAL_UNVERIFIED',
  'ESTIMATED',
  'ILLUSTRATIVE',
  'MISSING',
]);

export const CanonicalObservationSchema = z.object({
  indicatorId: z.string().min(1),
  administrativeUnitId: z.string().min(1),
  administrativeLevel: z.enum(['state', 'district', 'mandal', 'historical_district_13']),
  value: z.union([z.number().finite(), z.string(), z.null()]),
  unit: z.string().min(1),
  referencePeriod: z.string().min(1),
  publicationDate: z.string().nullable(),
  sourceName: z.string().min(1),
  sourceUrlOrReference: z.string().min(1),
  provenanceClassification: UnifiedProvenanceSchema,
  validationStatus: z.enum(['validated', 'pending', 'unverified', 'failed', 'missing']),
  datasetVersion: z.string().min(1),
  ingestionTimestamp: z.string().nullable(),
  isBackcastedOrSimulated: z.boolean().optional(),
  notes: z.string().optional(),
});

export interface TransformationTrace {
  operation: string;
  inputCount: number;
  outputCount: number;
  missingPreservedCount: number;
  executedAtUtc: string;
  notes: string;
}

export function preserveMissingValue(
  raw: number | null | undefined,
  provenance: UnifiedProvenanceClassification
): { value: number | null; provenance: UnifiedProvenanceClassification } {
  if (raw === null || raw === undefined || !Number.isFinite(raw)) {
    return { value: null, provenance: 'MISSING' };
  }
  return { value: raw, provenance };
}

export function filterObservationsByProvenance<T>(
  observations: CanonicalObservation<T>[],
  allowed: UnifiedProvenanceClassification[]
): CanonicalObservation<T>[] {
  const allowedSet = new Set(allowed);
  return observations.filter((obs) => allowedSet.has(obs.provenanceClassification));
}

export function assertNoOfficialPromotionWithoutVerification<T>(
  obs: CanonicalObservation<T>
): void {
  if (
    obs.provenanceClassification === 'OFFICIAL_VERIFIED' &&
    obs.validationStatus !== 'validated'
  ) {
    throw new Error(
      `Provenance violation for ${obs.indicatorId} (${obs.administrativeUnitId}): cannot be OFFICIAL_VERIFIED when validationStatus is "${obs.validationStatus}".`
    );
  }
  if (obs.isBackcastedOrSimulated && obs.provenanceClassification === 'OFFICIAL_VERIFIED') {
    throw new Error(
      `Provenance violation for ${obs.indicatorId}: back-casted or simulated data cannot be labeled OFFICIAL_VERIFIED.`
    );
  }
}
