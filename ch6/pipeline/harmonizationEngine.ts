import fs from 'fs';
import { computePolygonAreaSqKm, normalizeDistrictSlug } from './geoValidator';
import type {
  CanonicalDistrict26,
  DistrictCrosswalkSummary,
  HistoricalSplitEvent,
  Livestock13District2019,
  Livestock26DistrictHarmonizationRow,
  MandalCrosswalkRecord,
} from './types';

export interface CanonicalDistrictMeta {
  districtId: string;
  canonicalName: string;
  lgdDistrictCode: number;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  gazetteMandals2022: number;
  predecessor13LgdCodes: number[];
  predecessor13Names: string[];
}

/**
 * Authoritative 26-District Canonical Master (April 4, 2022 Reorganisation Baseline)
 * with Ministry of Panchayati Raj LGD codes (State Code 28).
 */
export const CANONICAL_26_MASTER: CanonicalDistrictMeta[] = [
  { districtId: 'srikakulam', canonicalName: 'Srikakulam', lgdDistrictCode: 519, region: 'North Andhra', gazetteMandals2022: 30, predecessor13LgdCodes: [519], predecessor13Names: ['Srikakulam'] },
  { districtId: 'parvathipuram-manyam', canonicalName: 'Parvathipuram Manyam', lgdDistrictCode: 743, region: 'North Andhra', gazetteMandals2022: 15, predecessor13LgdCodes: [521, 519], predecessor13Names: ['Vizianagaram', 'Srikakulam'] },
  { districtId: 'vizianagaram', canonicalName: 'Vizianagaram', lgdDistrictCode: 521, region: 'North Andhra', gazetteMandals2022: 27, predecessor13LgdCodes: [521, 519], predecessor13Names: ['Vizianagaram', 'Srikakulam'] },
  { districtId: 'visakhapatnam', canonicalName: 'Visakhapatnam', lgdDistrictCode: 520, region: 'North Andhra', gazetteMandals2022: 11, predecessor13LgdCodes: [520], predecessor13Names: ['Visakhapatnam'] },
  { districtId: 'anakapalli', canonicalName: 'Anakapalli', lgdDistrictCode: 744, region: 'North Andhra', gazetteMandals2022: 24, predecessor13LgdCodes: [520], predecessor13Names: ['Visakhapatnam'] },
  { districtId: 'alluri-sitharama-raju', canonicalName: 'Alluri Sitharama Raju', lgdDistrictCode: 745, region: 'North Andhra', gazetteMandals2022: 22, predecessor13LgdCodes: [520, 505], predecessor13Names: ['Visakhapatnam', 'East Godavari'] },
  { districtId: 'kakinada', canonicalName: 'Kakinada', lgdDistrictCode: 746, region: 'Coastal Andhra', gazetteMandals2022: 21, predecessor13LgdCodes: [505], predecessor13Names: ['East Godavari'] },
  { districtId: 'east-godavari', canonicalName: 'East Godavari', lgdDistrictCode: 505, region: 'Coastal Andhra', gazetteMandals2022: 19, predecessor13LgdCodes: [505, 523], predecessor13Names: ['East Godavari', 'West Godavari'] },
  { districtId: 'konaseema', canonicalName: 'Dr. B.R. Ambedkar Konaseema', lgdDistrictCode: 747, region: 'Coastal Andhra', gazetteMandals2022: 22, predecessor13LgdCodes: [505], predecessor13Names: ['East Godavari'] },
  { districtId: 'west-godavari', canonicalName: 'West Godavari', lgdDistrictCode: 523, region: 'Coastal Andhra', gazetteMandals2022: 20, predecessor13LgdCodes: [523], predecessor13Names: ['West Godavari'] },
  { districtId: 'eluru', canonicalName: 'Eluru', lgdDistrictCode: 748, region: 'Coastal Andhra', gazetteMandals2022: 27, predecessor13LgdCodes: [523, 510], predecessor13Names: ['West Godavari', 'Krishna'] },
  { districtId: 'krishna', canonicalName: 'Krishna', lgdDistrictCode: 510, region: 'Coastal Andhra', gazetteMandals2022: 25, predecessor13LgdCodes: [510], predecessor13Names: ['Krishna'] },
  { districtId: 'ntr', canonicalName: 'NTR', lgdDistrictCode: 749, region: 'Coastal Andhra', gazetteMandals2022: 20, predecessor13LgdCodes: [510], predecessor13Names: ['Krishna'] },
  { districtId: 'guntur', canonicalName: 'Guntur', lgdDistrictCode: 506, region: 'Coastal Andhra', gazetteMandals2022: 18, predecessor13LgdCodes: [506], predecessor13Names: ['Guntur'] },
  { districtId: 'palnadu', canonicalName: 'Palnadu', lgdDistrictCode: 751, region: 'Coastal Andhra', gazetteMandals2022: 28, predecessor13LgdCodes: [506], predecessor13Names: ['Guntur'] },
  { districtId: 'bapatla', canonicalName: 'Bapatla', lgdDistrictCode: 750, region: 'Coastal Andhra', gazetteMandals2022: 25, predecessor13LgdCodes: [506, 517], predecessor13Names: ['Guntur', 'Prakasam'] },
  { districtId: 'prakasam', canonicalName: 'Prakasam', lgdDistrictCode: 517, region: 'Coastal Andhra', gazetteMandals2022: 38, predecessor13LgdCodes: [517], predecessor13Names: ['Prakasam'] },
  { districtId: 'nellore', canonicalName: 'Sri Potti Sriramulu Nellore', lgdDistrictCode: 515, region: 'Coastal Andhra', gazetteMandals2022: 38, predecessor13LgdCodes: [515, 517], predecessor13Names: ['SPSR Nellore', 'Prakasam'] },
  { districtId: 'kurnool', canonicalName: 'Kurnool', lgdDistrictCode: 511, region: 'Rayalaseema', gazetteMandals2022: 26, predecessor13LgdCodes: [511], predecessor13Names: ['Kurnool'] },
  { districtId: 'nandyal', canonicalName: 'Nandyal', lgdDistrictCode: 755, region: 'Rayalaseema', gazetteMandals2022: 29, predecessor13LgdCodes: [511], predecessor13Names: ['Kurnool'] },
  { districtId: 'ananthapuramu', canonicalName: 'Ananthapuramu', lgdDistrictCode: 502, region: 'Rayalaseema', gazetteMandals2022: 31, predecessor13LgdCodes: [502], predecessor13Names: ['Ananthapuramu'] },
  { districtId: 'sri-sathya-sai', canonicalName: 'Sri Sathya Sai', lgdDistrictCode: 754, region: 'Rayalaseema', gazetteMandals2022: 32, predecessor13LgdCodes: [502], predecessor13Names: ['Ananthapuramu'] },
  { districtId: 'ysr-kadapa', canonicalName: 'YSR Kadapa', lgdDistrictCode: 504, region: 'Rayalaseema', gazetteMandals2022: 36, predecessor13LgdCodes: [504], predecessor13Names: ['Y.S.R. Kadapa'] },
  { districtId: 'annamayya', canonicalName: 'Annamayya', lgdDistrictCode: 753, region: 'Rayalaseema', gazetteMandals2022: 30, predecessor13LgdCodes: [504, 503], predecessor13Names: ['Y.S.R. Kadapa', 'Chittoor'] },
  { districtId: 'chittoor', canonicalName: 'Chittoor', lgdDistrictCode: 503, region: 'Rayalaseema', gazetteMandals2022: 31, predecessor13LgdCodes: [503], predecessor13Names: ['Chittoor'] },
  { districtId: 'tirupati', canonicalName: 'Tirupati', lgdDistrictCode: 752, region: 'Rayalaseema', gazetteMandals2022: 34, predecessor13LgdCodes: [503, 515], predecessor13Names: ['Chittoor', 'SPSR Nellore'] },
];

export function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export interface HarmonizationOutput {
  districts26Master: CanonicalDistrict26[];
  mandalCrosswalk: MandalCrosswalkRecord[];
  districtCrosswalk13to26: DistrictCrosswalkSummary[];
  historicalSplits: HistoricalSplitEvent[];
  post2025EvolutionSummary: {
    markapuramLgd790Mandals: number;
    polavaramLgd791Mandals: number;
    totalPost2025Mandals: number;
    totalPost2025Villages: number;
    totalPre2022LgdMandals: number;
    totalHistoricalMandalPolygons: number;
    exactLgdCodeMatches: number;
    normalizedNameMatches: number;
    unmatchedNewOrUrbanMandals: number;
  };
}

/**
 * Maps a post-2025 district LGD code back to its canonical April-2022 26-district LGD code
 * using the pre-2022 parent district when a mandal belongs to Markapuram (790) or Polavaram (791).
 */
function resolveCanonical26DistrictCode(
  post2025DistLgd: number,
  old13DistLgd: number | null
): { lgdCode: number; name: string } {
  const direct = CANONICAL_26_MASTER.find((d) => d.lgdDistrictCode === post2025DistLgd);
  if (direct) return { lgdCode: direct.lgdDistrictCode, name: direct.canonicalName };
  // Post-2025 Markapuram (790) was carved out of Prakasam (517) in the 26-district baseline
  if (post2025DistLgd === 790) return { lgdCode: 517, name: 'Prakasam' };
  // Post-2025 Polavaram (791) comprises mandals carved out of Alluri Sitharama Raju (745) / Eluru (748)
  if (post2025DistLgd === 791) {
    if (old13DistLgd === 523) return { lgdCode: 748, name: 'Eluru' };
    return { lgdCode: 745, name: 'Alluri Sitharama Raju' };
  }
  return { lgdCode: post2025DistLgd, name: `Unknown (${post2025DistLgd})` };
}

export function buildGeographicHarmonization(paths: {
  lgdDistrictsCsv: string;
  lgdSubdistrictsPre2022Csv: string;
  lgdVillagesPost2022Csv: string;
  subdistrictsGeoJson: string;
  historicalSplitsCsv: string;
  geoAreaBySlug: Record<string, { areaSqKm: number; centroidLngLat: [number, number] }>;
}): HarmonizationOutput {
  // 1. Parse LGD 26 Districts CSV (Census 2001/2011 codes + official LGD district codes)
  const distRows = fs
    .readFileSync(paths.lgdDistrictsCsv, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(1)
    .map(parseCsvLine)
    .filter((r) => r[0] === '28');

  const lgdDistMeta = new Map<number, { c2001: string | null; c2011: string | null }>();
  for (const r of distRows) {
    const code = Number(r[2]);
    lgdDistMeta.set(code, {
      c2001: r[4] && r[4] !== '0' ? r[4] : null,
      c2011: r[5] && r[5] !== '0' ? r[5] : null,
    });
  }

  // 2. Parse Pre-2022 LGD Subdistricts (678 AP mandals -> 13 original districts)
  const pre2022Rows = fs
    .readFileSync(paths.lgdSubdistrictsPre2022Csv, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(1)
    .map(parseCsvLine)
    .filter((r) => r[1] === '28');

  const pre2022ByMandalCode = new Map<
    number,
    { oldDistCode: number; oldDistName: string; mandalName: string }
  >();
  const pre2022ByNormalizedName = new Map<
    string,
    { mandalCode: number; oldDistCode: number; oldDistName: string; mandalName: string }
  >();
  for (const r of pre2022Rows) {
    const oldDistCode = Number(r[3]);
    const oldDistName = r[4];
    const mandalCode = Number(r[5]);
    const mandalName = r[7];
    pre2022ByMandalCode.set(mandalCode, { oldDistCode, oldDistName, mandalName });
    const normKey = mandalName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!pre2022ByNormalizedName.has(normKey)) {
      pre2022ByNormalizedName.set(normKey, { mandalCode, oldDistCode, oldDistName, mandalName });
    }
  }

  // 3. Parse 670 historical mandal polygons (Subdt_LGD -> computed geodesic area)
  const subGj = JSON.parse(fs.readFileSync(paths.subdistrictsGeoJson, 'utf8')) as {
    features: Array<{
      properties: { Subdt_LGD?: number | string; sdtname?: string; Dist_LGD?: number | string };
      geometry: { type: string; coordinates: unknown };
    }>;
  };
  const polygonAreaByMandalLgd = new Map<number, number>();
  for (const feat of subGj.features) {
    const code = Number(feat.properties.Subdt_LGD);
    if (!Number.isFinite(code)) continue;
    let area = 0;
    if (feat.geometry.type === 'Polygon') {
      area = computePolygonAreaSqKm(feat.geometry.coordinates as number[][][]);
    } else if (feat.geometry.type === 'MultiPolygon') {
      for (const poly of feat.geometry.coordinates as number[][][][]) {
        area += computePolygonAreaSqKm(poly);
      }
    }
    polygonAreaByMandalLgd.set(code, Number(((polygonAreaByMandalLgd.get(code) ?? 0) + area).toFixed(2)));
  }

  // 4. Parse Post-2022/2025 LGD Village-Mandal-District CSV (17,954 villages, 688 mandals, 28 districts)
  const villageLines = fs
    .readFileSync(paths.lgdVillagesPost2022Csv, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean);

  const postMandals = new Map<
    number,
    {
      mandalLgdCode: number;
      mandalName: string;
      post2025DistrictLgdCode: number;
      post2025DistrictName: string;
      villageCount: number;
    }
  >();

  let totalPost2025Villages = 0;
  for (let i = 1; i < villageLines.length; i++) {
    const cols = parseCsvLine(villageLines[i]);
    if (cols.length < 6) continue;
    totalPost2025Villages++;
    const distName = cols[1];
    const distCode = Number(cols[2]);
    const mandalName = cols[3];
    const mandalCode = Number(cols[4]);
    if (!Number.isFinite(mandalCode)) continue;
    const existing = postMandals.get(mandalCode);
    if (existing) {
      existing.villageCount++;
    } else {
      postMandals.set(mandalCode, {
        mandalLgdCode: mandalCode,
        mandalName,
        post2025DistrictLgdCode: distCode,
        post2025DistrictName: distName,
        villageCount: 1,
      });
    }
  }

  // 5. Join Pre-2022 13-District LGD Mandals <-> Post-2022/2025 Mandals
  const mandalCrosswalk: MandalCrosswalkRecord[] = [];
  let exactLgdCodeMatches = 0;
  let normalizedNameMatches = 0;
  let unmatchedNewOrUrbanMandals = 0;
  let markapuramLgd790Mandals = 0;
  let polavaramLgd791Mandals = 0;

  const matchedMandalsBy26Dist = new Map<number, number>();
  const villagesBy26Dist = new Map<number, number>();

  for (const m of [...postMandals.values()].sort((a, b) => a.mandalLgdCode - b.mandalLgdCode)) {
    if (m.post2025DistrictLgdCode === 790) markapuramLgd790Mandals++;
    if (m.post2025DistrictLgdCode === 791) polavaramLgd791Mandals++;

    const exactPre = pre2022ByMandalCode.get(m.mandalLgdCode);
    let oldCode: number | null = null;
    let oldName: string | null = null;
    let matchMethod: MandalCrosswalkRecord['matchMethod'] = 'UNMATCHED_NEW_OR_URBAN';

    if (exactPre) {
      oldCode = exactPre.oldDistCode;
      oldName = exactPre.oldDistName;
      matchMethod = 'EXACT_LGD_CODE';
      exactLgdCodeMatches++;
    } else {
      const normKey = m.mandalName.toLowerCase().replace(/[^a-z0-9]/g, '');
      const byName = pre2022ByNormalizedName.get(normKey);
      if (byName) {
        oldCode = byName.oldDistCode;
        oldName = byName.oldDistName;
        matchMethod = 'NORMALIZED_NAME';
        normalizedNameMatches++;
      } else {
        unmatchedNewOrUrbanMandals++;
      }
    }

    const canonical26 = resolveCanonical26DistrictCode(m.post2025DistrictLgdCode, oldCode);
    matchedMandalsBy26Dist.set(
      canonical26.lgdCode,
      (matchedMandalsBy26Dist.get(canonical26.lgdCode) ?? 0) + 1
    );
    villagesBy26Dist.set(
      canonical26.lgdCode,
      (villagesBy26Dist.get(canonical26.lgdCode) ?? 0) + m.villageCount
    );

    const polyArea = polygonAreaByMandalLgd.get(m.mandalLgdCode) ?? null;

    mandalCrosswalk.push({
      mandalLgdCode: m.mandalLgdCode,
      mandalName: m.mandalName,
      oldDistrict13LgdCode: oldCode,
      oldDistrict13Name: oldName,
      newDistrict26LgdCode: canonical26.lgdCode,
      newDistrict26Name: canonical26.name,
      post2025DistrictLgdCode: m.post2025DistrictLgdCode,
      post2025DistrictName: m.post2025DistrictName,
      hasHistoricalPolygon: polyArea !== null,
      polygonAreaSqKm: polyArea,
      villageCount: m.villageCount,
      matchMethod,
    });
  }

  // 6. Build 13 -> 26 District Crosswalk Summary from real LGD mandal joins
  const old13Codes = [519, 521, 520, 505, 523, 510, 506, 517, 515, 511, 502, 504, 503];
  const old13NameMap: Record<number, string> = {
    519: 'Srikakulam',
    521: 'Vizianagaram',
    520: 'Visakhapatnam',
    505: 'East Godavari',
    523: 'West Godavari',
    510: 'Krishna',
    506: 'Guntur',
    517: 'Prakasam',
    515: 'SPSR Nellore',
    511: 'Kurnool',
    502: 'Ananthapuramu',
    504: 'Y.S.R. Kadapa',
    503: 'Chittoor',
  };

  const districtCrosswalk13to26: DistrictCrosswalkSummary[] = old13Codes.map((oldCode) => {
    const preCount = [...pre2022ByMandalCode.values()].filter((r) => r.oldDistCode === oldCode).length;
    const mapped = mandalCrosswalk.filter((m) => m.oldDistrict13LgdCode === oldCode);
    const byNew = new Map<number, { name: string; count: number }>();
    for (const m of mapped) {
      if (m.newDistrict26LgdCode === null || m.newDistrict26Name === null) continue;
      const cur = byNew.get(m.newDistrict26LgdCode) ?? { name: m.newDistrict26Name, count: 0 };
      cur.count++;
      byNew.set(m.newDistrict26LgdCode, cur);
    }
    const successorDistribution = [...byNew.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .map(([newCode, info]) => ({
        newDistrict26Name: info.name,
        newDistrict26LgdCode: newCode,
        mandalsMapped: info.count,
        mandalSharePct: Number(((info.count / Math.max(1, mapped.length)) * 100).toFixed(2)),
      }));

    const succCount = successorDistribution.length;
    const splitCardinality: DistrictCrosswalkSummary['splitCardinality'] =
      succCount >= 4 ? '1:4' : succCount === 3 ? '1:3' : succCount === 2 ? '1:2' : '1:1';

    return {
      oldDistrict13LgdCode: oldCode,
      oldDistrict13Name: old13NameMap[oldCode],
      pre2022LgdMandalCount: preCount,
      matchedTo26Count: mapped.length,
      unmatchedCount: Math.max(0, preCount - mapped.length),
      splitCardinality,
      successorDistribution,
      safeForProportionalDisaggregation: false,
      crosswalkRationale: `Mapped via exact LGD sub-district code join (${mapped.length}/${preCount} pre-2022 mandals). Because economic output, population, and livestock density vary sharply across urban, deltaic, coastal, and agency/tribal mandals, mandal count shares MUST NOT be used to proportionally disaggregate historical 13-district totals into 26-district observations.`,
    };
  });

  // 7. Build Canonical 26-District Master Table
  const districts26Master: CanonicalDistrict26[] = CANONICAL_26_MASTER.map((d) => {
    const lgdInfo = lgdDistMeta.get(d.lgdDistrictCode);
    const geo = paths.geoAreaBySlug[d.districtId];
    let post2025Note: string | null = null;
    if (d.districtId === 'prakasam') {
      post2025Note = `Post-2025 LGD evolution carved Markapuram (LGD 790, ${markapuramLgd790Mandals} mandals) from Prakasam; canonical VIJAYAAP baseline retains April 2022 26-district geometry.`;
    } else if (d.districtId === 'alluri-sitharama-raju' || d.districtId === 'eluru') {
      post2025Note = `Post-2025 LGD evolution carved Polavaram (LGD 791, ${polavaramLgd791Mandals} mandals) from ASR/Eluru tribal belt; canonical VIJAYAAP baseline retains April 2022 26-district geometry.`;
    }

    return {
      districtId: d.districtId,
      canonicalName: d.canonicalName,
      lgdDistrictCode: d.lgdDistrictCode,
      apStateCode: 28,
      region: d.region,
      predecessor13Names: d.predecessor13Names,
      predecessor13LgdCodes: d.predecessor13LgdCodes,
      census2001Code: lgdInfo?.c2001 ?? null,
      census2011Code: lgdInfo?.c2011 ?? null,
      gazetteMandals2022: d.gazetteMandals2022,
      lgdMatchedMandals: matchedMandalsBy26Dist.get(d.lgdDistrictCode) ?? 0,
      lgdVillagesCount: villagesBy26Dist.get(d.lgdDistrictCode) ?? 0,
      geoAreaSqKm: geo?.areaSqKm ?? null,
      centroidLngLat: geo?.centroidLngLat ?? null,
      post2025Note,
    };
  });

  // 8. Parse Historical District Splits CSV (1951–2024) for Andhra Pradesh
  const splitLines = fs
    .readFileSync(paths.historicalSplitsCsv, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .slice(1)
    .map(parseCsvLine)
    .filter((r) => /Andhra Pradesh/i.test(r[0] ?? ''));

  const historicalSplits: HistoricalSplitEvent[] = splitLines.map((r) => ({
    stateLabel: r[0] ?? 'Andhra Pradesh',
    decade: r[1] ?? '',
    year: Number(r[2]) || 0,
    parentDistrict: r[3] ?? '',
    childDistrict: r[4] ?? '',
  }));

  return {
    districts26Master,
    mandalCrosswalk,
    districtCrosswalk13to26,
    historicalSplits,
    post2025EvolutionSummary: {
      markapuramLgd790Mandals,
      polavaramLgd791Mandals,
      totalPost2025Mandals: postMandals.size,
      totalPost2025Villages,
      totalPre2022LgdMandals: pre2022ByMandalCode.size,
      totalHistoricalMandalPolygons: subGj.features.length,
      exactLgdCodeMatches,
      normalizedNameMatches,
      unmatchedNewOrUrbanMandals,
    },
  };
}

/**
 * Constructs the Chapter 6 Non-Fabricated 26-District Livestock Harmonization Registry.
 * Strictly enforces null actuals for 26 districts (never proportionally allocates 13-district totals)
 * while attaching exact parent-13 envelopes and crosswalk complexity metadata.
 */
export function buildLivestock26Harmonization(
  livestock13: Livestock13District2019[]
): Livestock26DistrictHarmonizationRow[] {
  const byOldCode = new Map<number, Livestock13District2019>(
    livestock13.map((r) => [r.oldDistrict13LgdCode, r])
  );

  return CANONICAL_26_MASTER.map((d) => {
    const parents = d.predecessor13LgdCodes
      .map((code) => byOldCode.get(code))
      .filter((x): x is Livestock13District2019 => Boolean(x));

    const maxCattle = parents.reduce((s, p) => s + p.cattle, 0);
    const maxBuffalo = parents.reduce((s, p) => s + p.buffalo, 0);
    const maxSheep = parents.reduce((s, p) => s + p.sheep, 0);
    const maxGoat = parents.reduce((s, p) => s + p.goat, 0);

    const isMultiParent = d.predecessor13LgdCodes.length > 1;

    return {
      district26Id: d.districtId,
      district26Name: d.canonicalName,
      lgdDistrictCode: d.lgdDistrictCode,
      parent13Districts: d.predecessor13Names,
      splitComplexity: isMultiParent ? 'MULTI_PARENT_REORGANISATION' : 'DIRECT_SUBSET_SINGLE_PARENT',
      cattle2019Actual: null,
      buffalo2019Actual: null,
      sheep2019Actual: null,
      goat2019Actual: null,
      harmonizationStatus: 'UNAVAILABLE_PENDING_MANDAL_MICRODATA',
      parent13EnvelopeCattleMax: maxCattle,
      parent13EnvelopeBuffaloMax: maxBuffalo,
      parent13EnvelopeSheepMax: maxSheep,
      parent13EnvelopeGoatMax: maxGoat,
      proportionalAllocationProhibited: true,
      methodologyNote: isMultiParent
        ? `${d.canonicalName} merges mandals from ${d.predecessor13Names.join(' & ')}. Official 20th Livestock Census (2019) counts exist only at 13-district level; mandal-level LGD microdata are required for bottom-up aggregation.`
        : `${d.canonicalName} is a strict geographic subset of original ${d.predecessor13Names[0]} district. Proportional disaggregation by area or mandal count is prohibited because livestock density varies sharply across urban/rural mandals.`,
    };
  });
}

export function getCanonicalMaps(): {
  lgdCodeBySlug: Record<string, number>;
  canonicalNameBySlug: Record<string, string>;
} {
  const lgdCodeBySlug: Record<string, number> = {};
  const canonicalNameBySlug: Record<string, string> = {};
  for (const d of CANONICAL_26_MASTER) {
    lgdCodeBySlug[d.districtId] = d.lgdDistrictCode;
    canonicalNameBySlug[d.districtId] = d.canonicalName;
    lgdCodeBySlug[normalizeDistrictSlug(d.canonicalName)] = d.lgdDistrictCode;
    canonicalNameBySlug[normalizeDistrictSlug(d.canonicalName)] = d.canonicalName;
  }
  return { lgdCodeBySlug, canonicalNameBySlug };
}
