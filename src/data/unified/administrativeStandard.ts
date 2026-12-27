import { AP_DISTRICTS } from '../apDistricts';
import { HISTORICAL_LIVESTOCK_13 } from '../apSupplemental';
import { OFFICIAL_AP_MANDAL_COUNT } from '../../ingestion/dataQualityEngine';
import type {
  CanonicalDistrict,
  CanonicalHistoricalDistrict,
  CanonicalMandal,
  CanonicalState,
} from './canonicalTypes';

export const MANDAL_BENCHMARK_DISCREPANCY = {
  officialGazetteCount: OFFICIAL_AP_MANDAL_COUNT, // 679
  baselineSumCount: AP_DISTRICTS.reduce((sum, d) => sum + d.mandals, 0), // 680
  sourceRef: 'AP Reorganisation Gazette (G.O.Ms.No. 165–192, Apr 2022)',
  note: 'Baseline apDistricts.ts sums to 680 mandals vs 679 statutory mandals; no mandal codes or polygons are fabricated.',
} as const;

export const CANONICAL_STATE_AP: CanonicalState = {
  id: 'state-ap',
  code: 'AP',
  name: 'Andhra Pradesh',
  officialDistrictCount: 26,
  officialMandalCount: OFFICIAL_AP_MANDAL_COUNT,
  baselineReportedMandalCount: MANDAL_BENCHMARK_DISCREPANCY.baselineSumCount,
  sourceRef: MANDAL_BENCHMARK_DISCREPANCY.sourceRef,
};

export const CANONICAL_DISTRICTS_26: CanonicalDistrict[] = AP_DISTRICTS.map((d) => ({
  id: d.id,
  code: d.code,
  name: d.name,
  stateId: 'state-ap',
  region: d.region,
  predecessor13Name: d.predecessor13,
  baselineMandalsReported: d.mandals,
  provenance: 'ILLUSTRATIVE',
}));

const DISTRICT_BY_ID = new Map(CANONICAL_DISTRICTS_26.map((d) => [d.id, d]));

const DISTRICT_ALIAS_MAP: Record<string, string> = {
  visakhapatnam: 'visakhapatnam',
  vizag: 'visakhapatnam',
  vsp: 'visakhapatnam',
  'ap-vsp': 'visakhapatnam',
  ntr: 'ntr',
  vijayawada: 'ntr',
  'east godavari': 'east-godavari',
  'west godavari': 'west-godavari',
  'ysr kadapa': 'ysr-kadapa',
  kadapa: 'ysr-kadapa',
  ysr: 'ysr-kadapa',
  'alluri sitharama raju': 'alluri-sitharama-raju',
  asr: 'alluri-sitharama-raju',
  'sri sathya sai': 'sri-sathya-sai',
  'dr br ambedkar konaseema': 'konaseema',
  konaseema: 'konaseema',
  'sri potti sriramulu nellore': 'nellore',
  'spsr nellore': 'nellore',
  nellore: 'nellore',
};

export const CANONICAL_HISTORICAL_DISTRICTS_13: CanonicalHistoricalDistrict[] =
  HISTORICAL_LIVESTOCK_13.map((h) => ({
    id: h.oldDistrictId,
    name: h.oldDistrictName,
    region: h.region,
    areaSqKm: h.areaSqKm,
    successorDistrictIds: h.successorDistricts
      .map((name) => resolveCanonicalDistrictId(name))
      .filter((id): id is string => id !== null),
    disaggregationSupported: false,
    provenance: 'ILLUSTRATIVE',
  }));

/**
 * Authoritative mandal records are pending acquisition; no fabricated mandal
 * codes or boundaries are included here.
 */
export const CANONICAL_MANDALS_VERIFIED: CanonicalMandal[] = [];

export function resolveCanonicalDistrictId(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, ' ');
  const slug = cleaned.replace(/\s+/g, '-');

  if (DISTRICT_BY_ID.has(slug)) return slug;
  if (DISTRICT_ALIAS_MAP[cleaned]) return DISTRICT_ALIAS_MAP[cleaned];

  const byCode = CANONICAL_DISTRICTS_26.find(
    (d) => d.code.toLowerCase() === cleaned || d.name.toLowerCase() === cleaned
  );
  return byCode ? byCode.id : null;
}

export function getCanonicalDistrict(idOrAlias: string): CanonicalDistrict | undefined {
  const resolved = resolveCanonicalDistrictId(idOrAlias);
  return resolved ? DISTRICT_BY_ID.get(resolved) : undefined;
}
