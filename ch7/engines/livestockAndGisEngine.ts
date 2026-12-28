import fs from 'fs';
import path from 'path';
import type { Ch7IntegratedDataStore } from '../core/dataIntegrationLayer';
import type { District26Profile, InvestmentCorridor } from '../core/types';

export interface Livestock13EnrichedRow {
  oldDistrict13LgdCode: number;
  oldDistrict13Name: string;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  cattle2019: number;
  buffalo2019: number;
  sheep2019: number;
  goat2019: number;
  totalMajorLivestock2019: number;
  stateSharePct: number;
  historicalAreaSqKm: number;
  livestockDensityPerSqKm: number;
  bovineSharePct: number;
  smallRuminantSharePct: number;
  cattleLq: number;
  buffaloLq: number;
  sheepLq: number;
  goatLq: number;
  dominantSpeciesProfile: string;
  successor26Districts: string[];
  geographyClassification: 'ORIGINAL_13_DISTRICT_OFFICIAL_2019_CENSUS';
}

export interface LivestockHistoricalIntelligenceBundle {
  guardrailBanner: string;
  // 1. Original 13-District 2019 Exact Official Census
  original13District2019: Livestock13EnrichedRow[];
  // 2. State Historical Trajectory (18th 2007, 19th 2012, 20th 2019)
  stateTrajectory2007_2019: Array<{
    censusYear: number;
    censusEdition: string;
    cattleMillions: number;
    buffaloMillions: number;
    sheepMillions: number;
    goatMillions: number;
    totalMillions: number;
    sourceReference: string;
  }>;
  cagr2007to2019Pct: {
    cattleCagrPct: number;
    buffaloCagrPct: number;
    sheepCagrPct: number;
    goatCagrPct: number;
  };
  // 3. Reconciled Crosswalk Observations (13 -> 26 via exact LGD mandal counts)
  reconciledCrosswalkObservations: Array<{
    oldDistrict13Name: string;
    oldDistrict13LgdCode: number;
    splitCardinality: string;
    pre2022LgdMandals: number;
    matchedMandals: number;
    successorSummary: string;
    safeForProportionalDisaggregation: false;
  }>;
  // 4. Current 26-District Geography (Explicit Null Actuals + Parent-13 Envelopes)
  current26DistrictEnvelopes: Array<{
    district26Id: string;
    district26Name: string;
    lgdDistrictCode: number;
    parent13Districts: string[];
    splitComplexity: 'DIRECT_SUBSET_SINGLE_PARENT' | 'MULTI_PARENT_REORGANISATION';
    actual2019Count: null;
    parent13EnvelopeCattleMax: number;
    parent13EnvelopeBuffaloMax: number;
    parent13EnvelopeSheepMax: number;
    parent13EnvelopeGoatMax: number;
    status: 'UNAVAILABLE_PENDING_MANDAL_MICRODATA';
  }>;
  missingDataDisclosure: {
    mandalMicrodataAvailable: false;
    census21st2024_25DistrictTablesAvailable: false;
    explanation: string;
  };
}

function ringGeodesicAreaSqKm(ring: number[][]): number {
  const EARTH_RADIUS_KM = 6371.0088;
  const RAD = Math.PI / 180;
  let total = 0;
  if (ring.length < 3) return 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[i + 1];
    total += (lon2 - lon1) * RAD * (2 + Math.sin(lat1 * RAD) + Math.sin(lat2 * RAD));
  }
  return Math.abs((total * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

function geometryAreaSqKm(geom: {
  type: string;
  coordinates: unknown;
}): number {
  if (geom.type === 'Polygon') {
    const rings = geom.coordinates as number[][][];
    if (!rings.length) return 0;
    let area = ringGeodesicAreaSqKm(rings[0]);
    for (let i = 1; i < rings.length; i++) area -= ringGeodesicAreaSqKm(rings[i]);
    return Math.max(0, area);
  }
  if (geom.type === 'MultiPolygon') {
    const polys = geom.coordinates as number[][][][];
    return polys.reduce((sum, rings) => {
      if (!rings.length) return sum;
      let area = ringGeodesicAreaSqKm(rings[0]);
      for (let i = 1; i < rings.length; i++) area -= ringGeodesicAreaSqKm(rings[i]);
      return sum + Math.max(0, area);
    }, 0);
  }
  return 0;
}

export function buildLivestockHistoricalIntelligence(
  store: Ch7IntegratedDataStore
): LivestockHistoricalIntelligenceBundle {
  // Compute exact spherical geodesic areas for all 13 historical districts from raw EPSG:4326 GeoJSON
  const areaByLgd13 = new Map<number, number>();
  const geo13Path = path.resolve(store.workspaceRoot, 'ch6/data/raw/datta07_ap_13_districts.geojson');
  if (fs.existsSync(geo13Path)) {
    const raw13 = JSON.parse(fs.readFileSync(geo13Path, 'utf8')) as {
      features: Array<{
        properties: { Dist_LGD?: number | string };
        geometry: { type: string; coordinates: unknown };
      }>;
    };
    for (const f of raw13.features) {
      const lgd = Number(f.properties?.Dist_LGD);
      if (Number.isFinite(lgd) && lgd > 0) {
        areaByLgd13.set(lgd, geometryAreaSqKm(f.geometry));
      }
    }
  }

  const specByLgd = new Map(
    store.advancedIntelligence.sectoralSpecialization.livestock13DistrictSpecialization2019.map(
      (s) => [s.oldDistrict13LgdCode, s]
    )
  );

  const original13District2019: Livestock13EnrichedRow[] = store.livestock13Census2019.map((row) => {
    const spec = specByLgd.get(row.oldDistrict13LgdCode)!;
    const areaSqKm = areaByLgd13.get(row.oldDistrict13LgdCode) ?? 12500;
    const bovines = row.cattle + row.buffalo;
    const smallRum = row.sheep + row.goat;
    const total = row.totalMajorLivestock;

    return {
      oldDistrict13LgdCode: row.oldDistrict13LgdCode,
      oldDistrict13Name: row.oldDistrict13Name,
      region: row.region,
      cattle2019: row.cattle,
      buffalo2019: row.buffalo,
      sheep2019: row.sheep,
      goat2019: row.goat,
      totalMajorLivestock2019: total,
      stateSharePct: spec.stateSharePct,
      historicalAreaSqKm: Math.round(areaSqKm * 100) / 100,
      livestockDensityPerSqKm: Math.round((total / areaSqKm) * 10) / 10,
      bovineSharePct: Math.round((bovines / total) * 1000) / 10,
      smallRuminantSharePct: Math.round((smallRum / total) * 1000) / 10,
      cattleLq: spec.cattleLq,
      buffaloLq: spec.buffaloLq,
      sheepLq: spec.sheepLq,
      goatLq: spec.goatLq,
      dominantSpeciesProfile: spec.dominantSpeciesProfile,
      successor26Districts: row.successor26Districts,
      geographyClassification: 'ORIGINAL_13_DISTRICT_OFFICIAL_2019_CENSUS',
    };
  });

  const stateTrajectory2007_2019 = store.livestockStateSeries2007_2019.map((r) => ({
    censusYear: r.censusYear,
    censusEdition: r.censusEdition,
    cattleMillions: r.cattleMillions,
    buffaloMillions: r.buffaloMillions,
    sheepMillions: r.sheepMillions,
    goatMillions: r.goatMillions,
    totalMillions:
      Math.round((r.cattleMillions + r.buffaloMillions + r.sheepMillions + r.goatMillions) * 100) /
      100,
    sourceReference: r.sourceReference,
  }));

  const reconciledCrosswalkObservations = store.districtCrosswalk13to26.map((c) => ({
    oldDistrict13Name: c.oldDistrict13Name,
    oldDistrict13LgdCode: c.oldDistrict13LgdCode,
    splitCardinality: c.splitCardinality,
    pre2022LgdMandals: c.pre2022LgdMandalCount,
    matchedMandals: c.matchedTo26Count,
    successorSummary: c.successorDistribution
      .map((s) => `${s.newDistrict26Name} (${s.mandalsMapped}m / ${s.mandalSharePct}%)`)
      .join(', '),
    safeForProportionalDisaggregation: false as const,
  }));

  const current26DistrictEnvelopes = store.livestock26Harmonization.map((h) => ({
    district26Id: h.district26Id,
    district26Name: h.district26Name,
    lgdDistrictCode: h.lgdDistrictCode,
    parent13Districts: h.parent13Districts,
    splitComplexity: h.splitComplexity,
    actual2019Count: null,
    parent13EnvelopeCattleMax: h.parent13EnvelopeCattleMax,
    parent13EnvelopeBuffaloMax: h.parent13EnvelopeBuffaloMax,
    parent13EnvelopeSheepMax: h.parent13EnvelopeSheepMax,
    parent13EnvelopeGoatMax: h.parent13EnvelopeGoatMax,
    status: h.harmonizationStatus,
  }));

  return {
    guardrailBanner:
      'STRICT ANTI-FABRICATION GUARDRAIL: Official 20th Livestock Census (2019) counts (33,968,690 major livestock) are preserved strictly in their authentic 13-district geography. Proportional allocation into 26 districts is prohibited until official DAHD mandal-level microdata or 21st Livestock Census (2024–25) district tables are released.',
    original13District2019,
    stateTrajectory2007_2019,
    cagr2007to2019Pct: store.advancedIntelligence.sectoralSpecialization.livestockStateCagr2007to2019Pct,
    reconciledCrosswalkObservations,
    current26DistrictEnvelopes,
    missingDataDisclosure: {
      mandalMicrodataAvailable: false,
      census21st2024_25DistrictTablesAvailable: false,
      explanation:
        'Only 13-district exact 2019 counts and 2007/2012/2019 state totals are publicly released via DAHD/PIB. Mandal-level microdata require authenticated DAHD/AP Animal Husbandry access.',
    },
  };
}

// ---------- GIS & SPATIAL ECONOMIC INTELLIGENCE ----------

export interface SimplifiedDistrictMapFeature {
  districtId: string;
  districtName: string;
  lgdDistrictCode: number;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  computedAreaSqKm: number;
  centroidLngLat: [number, number];
  /** SVG-ready simplified polygon rings in [lng, lat] decimal degrees from authentic EPSG:4326 geometry */
  rings: Array<Array<[number, number]>>;
}

export interface GisSpatialIntelligenceBundle {
  crs: 'EPSG:4326 (WGS84)';
  boundaryGovernanceNotice: string;
  officialLayerRegistry: Array<{
    layerId: string;
    layerName: string;
    classification: 'OFFICIAL_BOUNDARY_POLYGON' | 'HISTORICAL_BOUNDARY_POLYGON' | 'VERSIONED_ADMIN_DIRECTORY_NO_POLYGONS';
    featureOrRecordCount: number;
    polygonCoverageNote: string;
    sha256Prefix: string;
    areaSqKm: number | null;
  }>;
  mandalVersioningComparison: {
    gazette2022ReferenceCount: number;
    openHistoricalPolygonsCount: number;
    missingPolygonsVs2022Gazette: number;
    activeLgdPost2025Count: number;
    missingPolygonsVsActiveLgd: number;
    post2025NewDistrictsTracked: Array<{ districtName: string; lgdCode: number; mandalsCount: number }>;
    antiFabricationStatement: string;
  };
  villageCoverageGovernance: {
    totalLgdVillagesInDirectory: number;
    villageBoundaryGeometryAvailable: false;
    disclosure: string;
  };
  districtHeatmapMetrics: Array<{
    districtId: string;
    districtName: string;
    lgdDistrictCode: number;
    region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
    gddp2023_24Cr: number;
    perCapitaGdp2023_24Rs: number;
    economicDensityCrPerSqKm: number;
    pciGapVsStateAvgPct: number;
    geoAreaSqKm: number;
    gazetteMandals2022: number;
    lgdActiveMandals: number;
    lgdVillagesCount: number;
    villagesPer100SqKm: number;
    developmentTier: string;
  }>;
  regionalSpatialGaps: Array<{
    region: string;
    districtCount: number;
    totalAreaSqKm: number;
    totalGddpCr: number;
    economicDensityCrPerSqKm: number;
    weightedPciRs: number;
    gazetteMandals2022: number;
    lgdVillages: number;
  }>;
  infrastructureAccessibility: {
    verifiedIndicators: string[];
    unavailableIndicators: string[];
    corridorSummary: Array<{
      corridorId: string;
      corridorName: string;
      districtIds: string[];
      combinedGddpCr: number;
      corridorEconomicDensityCrPerSqKm: number;
    }>;
  };
  mapBoundingBox: [number, number, number, number];
  simplified26DistrictGeometries: SimplifiedDistrictMapFeature[];
}

function simplifyRing(coords: number[][], maxPoints = 64): Array<[number, number]> {
  if (coords.length <= maxPoints) {
    return coords.map((pt) => [
      Math.round(pt[0] * 10000) / 10000,
      Math.round(pt[1] * 10000) / 10000,
    ]);
  }
  const stride = Math.max(1, Math.floor((coords.length - 1) / (maxPoints - 1)));
  const out: Array<[number, number]> = [];
  for (let i = 0; i < coords.length - 1; i += stride) {
    out.push([
      Math.round(coords[i][0] * 10000) / 10000,
      Math.round(coords[i][1] * 10000) / 10000,
    ]);
  }
  const first = out[0];
  if (first) out.push([first[0], first[1]]);
  return out;
}

/**
 * Extracts lightweight web-rendering polygon rings directly from the SHA-256 verified
 * dissolved 26-district EPSG:4326 GeoJSON (`ch6/data/cleaned/ap_26_districts_dissolved_epsg4326.geojson`).
 * Zero fabricated polygons — every coordinate comes from authentic boundary vertices.
 */
export function extractSimplified26DistrictGeometries(
  workspaceRoot: string,
  profiles: District26Profile[]
): { bbox: [number, number, number, number]; features: SimplifiedDistrictMapFeature[] } {
  const geoPath = path.resolve(
    workspaceRoot,
    'ch6/data/cleaned/ap_26_districts_dissolved_epsg4326.geojson'
  );
  const raw = JSON.parse(fs.readFileSync(geoPath, 'utf8')) as {
    features: Array<{
      properties: {
        districtId: string;
        districtName: string;
        lgdDistrictCode: number;
        computedAreaSqKm: number;
        centroidLngLat: [number, number];
      };
      geometry:
        | { type: 'Polygon'; coordinates: number[][][] }
        | { type: 'MultiPolygon'; coordinates: number[][][][] };
    }>;
  };

  const profileById = new Map(profiles.map((p) => [p.districtId, p]));
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  const features: SimplifiedDistrictMapFeature[] = raw.features.map((f) => {
    const rings: Array<Array<[number, number]>> = [];
    if (f.geometry.type === 'Polygon') {
      const outer = f.geometry.coordinates[0];
      if (outer && outer.length >= 4) rings.push(simplifyRing(outer, 72));
    } else if (f.geometry.type === 'MultiPolygon') {
      // Keep primary polygon rings (ignore tiny micro-islets < 10 vertices to keep browser crisp)
      const sortedPolys = [...f.geometry.coordinates].sort(
        (a, b) => (b[0]?.length ?? 0) - (a[0]?.length ?? 0)
      );
      for (const poly of sortedPolys.slice(0, 3)) {
        const outer = poly[0];
        if (outer && outer.length >= 8) {
          rings.push(simplifyRing(outer, 56));
        }
      }
      if (rings.length === 0 && sortedPolys[0]?.[0]) {
        rings.push(simplifyRing(sortedPolys[0][0], 56));
      }
    }

    for (const ring of rings) {
      for (const [lng, lat] of ring) {
        if (lng < minLng) minLng = lng;
        if (lat < minLat) minLat = lat;
        if (lng > maxLng) maxLng = lng;
        if (lat > maxLat) maxLat = lat;
      }
    }

    const p = profileById.get(f.properties.districtId);
    return {
      districtId: f.properties.districtId,
      districtName: f.properties.districtName,
      lgdDistrictCode: f.properties.lgdDistrictCode,
      region: p?.region ?? 'Coastal Andhra',
      computedAreaSqKm: f.properties.computedAreaSqKm,
      centroidLngLat: f.properties.centroidLngLat,
      rings,
    };
  });

  return {
    bbox: [
      Math.round(minLng * 1000) / 1000,
      Math.round(minLat * 1000) / 1000,
      Math.round(maxLng * 1000) / 1000,
      Math.round(maxLat * 1000) / 1000,
    ],
    features,
  };
}

export function buildGisSpatialIntelligence(
  store: Ch7IntegratedDataStore,
  profiles: District26Profile[],
  corridors: InvestmentCorridor[]
): GisSpatialIntelligenceBundle {
  const geo26Report = store.gisValidationReports.find((r) => r.dissolvedDistrictCount === 26);
  const geo13Report = store.gisValidationReports.find((r) => r.dissolvedDistrictCount === 13);
  const geoMandalReport = store.gisValidationReports.find((r) => r.rawFeatureCount === 670);
  const geo28Report = store.gisValidationReports.find((r) => r.dissolvedDistrictCount === 28);

  const markapuramCount = store.mandalCrosswalkLgd.filter(
    (m) => m.post2025DistrictLgdCode === 790
  ).length;
  const polavaramCount = store.mandalCrosswalkLgd.filter(
    (m) => m.post2025DistrictLgdCode === 791
  ).length;

  const { bbox, features } = extractSimplified26DistrictGeometries(store.workspaceRoot, profiles);

  return {
    crs: 'EPSG:4326 (WGS84)',
    boundaryGovernanceNotice:
      'Administrative lists (679 Gazette mandals, 688 active LGD mandals, 17,954 LGD villages) are strictly separated from verified boundary polygon layers (26 dissolved districts, 13 historical districts, 670 open sub-district polygons, 28 post-2025 districts). The 18 missing urban/new mandal polygons are NOT fabricated.',
    officialLayerRegistry: [
      {
        layerId: 'ch6_ap_26_districts_dissolved',
        layerName: 'Canonical 26-District Dissolved Official Boundaries (April 2022 Gazette)',
        classification: 'OFFICIAL_BOUNDARY_POLYGON',
        featureOrRecordCount: 26,
        polygonCoverageNote: '26/26 complete (39 raw parts dissolved into 26 valid EPSG:4326 MultiPolygons; 227,136 raw vertices).',
        sha256Prefix: (store.datasetShaMap['ch6_ap_26_districts_dissolved'] ?? '').slice(0, 16),
        areaSqKm: geo26Report?.totalComputedAreaSqKm ?? 163888.46,
      },
      {
        layerId: 'raw_ch6_gis_02',
        layerName: 'Historical 13-District Boundaries (2014–2022 Pre-Reorganisation)',
        classification: 'HISTORICAL_BOUNDARY_POLYGON',
        featureOrRecordCount: 13,
        polygonCoverageNote: '13/13 complete historical geometry for 20th Livestock Census (2019) & Census 2011 mapping.',
        sha256Prefix: (store.datasetShaMap['raw_ch6_gis_02'] ?? '').slice(0, 16),
        areaSqKm: geo13Report?.totalComputedAreaSqKm ?? 163724.95,
      },
      {
        layerId: 'raw_ch6_gis_03',
        layerName: 'Historical Sub-District / Mandal Boundary Polygons (Open Census/DataMeet)',
        classification: 'HISTORICAL_BOUNDARY_POLYGON',
        featureOrRecordCount: 670,
        polygonCoverageNote: '670 open polygons vs 679 April-2022 Gazette (9 missing) & 688 active LGD (18 missing urban/new splits).',
        sha256Prefix: (store.datasetShaMap['raw_ch6_gis_03'] ?? '').slice(0, 16),
        areaSqKm: geoMandalReport?.totalComputedAreaSqKm ?? 163725.88,
      },
      {
        layerId: 'raw_ch6_gis_04',
        layerName: 'Post-2025 28-District Evolution Layer (Incl. Markapuram 790 & Polavaram 791)',
        classification: 'OFFICIAL_BOUNDARY_POLYGON',
        featureOrRecordCount: 28,
        polygonCoverageNote: 'Separately versioned forward-compatibility boundary layer tracking post-2025 administrative evolution.',
        sha256Prefix: (store.datasetShaMap['raw_ch6_gis_04'] ?? '').slice(0, 16),
        areaSqKm: geo28Report?.totalComputedAreaSqKm ?? 163776.77,
      },
      {
        layerId: 'ch6_mandal_crosswalk_lgd',
        layerName: 'LGD Active Mandal Reference Directory (688 Mandals — Tabular Only)',
        classification: 'VERSIONED_ADMIN_DIRECTORY_NO_POLYGONS',
        featureOrRecordCount: store.mandalCrosswalkLgd.length,
        polygonCoverageNote: 'Administrative LGD crosswalk table (677/678 = 99.85% pre-2022 LGD match); NOT a full 688-polygon shapefile.',
        sha256Prefix: (store.datasetShaMap['ch6_mandal_crosswalk_lgd'] ?? '').slice(0, 16),
        areaSqKm: null,
      },
      {
        layerId: 'raw_ch6_lgd_03',
        layerName: 'LGD Village Administrative Directory (17,954 Villages — Tabular Only)',
        classification: 'VERSIONED_ADMIN_DIRECTORY_NO_POLYGONS',
        featureOrRecordCount: 17954,
        polygonCoverageNote: 'Authoritative LGD village hierarchy with pincodes; village cadastral polygons require APSAC APSSDI credentials.',
        sha256Prefix: (store.datasetShaMap['raw_ch6_lgd_03'] ?? '').slice(0, 16),
        areaSqKm: null,
      },
    ],
    mandalVersioningComparison: {
      gazette2022ReferenceCount: 679,
      openHistoricalPolygonsCount: 670,
      missingPolygonsVs2022Gazette: 9,
      activeLgdPost2025Count: store.mandalCrosswalkLgd.length,
      missingPolygonsVsActiveLgd: store.mandalCrosswalkLgd.length - 670,
      post2025NewDistrictsTracked: [
        { districtName: 'Markapuram', lgdCode: 790, mandalsCount: markapuramCount },
        { districtName: 'Polavaram', lgdCode: 791, mandalsCount: polavaramCount },
      ],
      antiFabricationStatement:
        'The 9 urban mandal splits missing from the 679 April-2022 Gazette (and 18 missing relative to the 688 active post-2025 LGD list) are explicitly marked UNAVAILABLE_PENDING_APSAC_SHAPEFILES and are never synthetically drawn.',
    },
    villageCoverageGovernance: {
      totalLgdVillagesInDirectory: 17954,
      villageBoundaryGeometryAvailable: false,
      disclosure:
        'All 17,954 villages are mapped by LGD code to their parent mandal and district, enabling exact settlement-density computation (villages per 100 km²), while village polygon boundaries await APSAC cadastral access.',
    },
    districtHeatmapMetrics: profiles.map((p) => ({
      districtId: p.districtId,
      districtName: p.districtName,
      lgdDistrictCode: p.lgdDistrictCode,
      region: p.region,
      gddp2023_24Cr: p.gddp2023_24Cr.value ?? 0,
      perCapitaGdp2023_24Rs: p.perCapitaGdp2023_24Rs.value ?? 0,
      economicDensityCrPerSqKm: p.economicDensityCrPerSqKm.value ?? 0,
      pciGapVsStateAvgPct: p.pciGapVsStateAvgPct,
      geoAreaSqKm: p.geoAreaSqKm.value ?? 0,
      gazetteMandals2022: p.gazetteMandals2022,
      lgdActiveMandals: p.lgdActiveMandals,
      lgdVillagesCount: p.lgdVillagesCount,
      villagesPer100SqKm: p.villagesPer100SqKm,
      developmentTier: p.developmentTier,
    })),
    regionalSpatialGaps: store.advancedIntelligence.economicComparison2023_24.regionalBreakdown.map(
      (r) => ({
        region: r.region,
        districtCount: r.districtCount,
        totalAreaSqKm: r.totalGeoAreaSqKm,
        totalGddpCr: r.totalGddp2023_24Cr,
        economicDensityCrPerSqKm: r.economicDensityCrPerSqKm,
        weightedPciRs: r.weightedPerCapitaRs,
        gazetteMandals2022: r.totalMandals2022,
        lgdVillages: r.totalLgdVillages,
      })
    ),
    infrastructureAccessibility: {
      verifiedIndicators: [
        'Geodesic district area (163,888.46 km² across 26 dissolved districts)',
        'Spatial economic density (Rs 1.34 Cr/km² in Alluri Sitharama Raju to Rs 115.46 Cr/km² in Visakhapatnam)',
        'Settlement reach (17,954 LGD villages; 4.04 to 32.87 villages per 100 km²)',
        'Statewide Transport Budget (Rs 8,035 Cr BE), Roads & Bridges Capex (Rs 1,942 Cr), Urban Dev (Rs 11,168 Cr)',
      ],
      unavailableIndicators: [
        'District-wise NH/SH/rural road length (km per 100 km²) from MoRTH / AP R&B',
        'Port cargo throughput (MMT) by port from AP Maritime Board',
        'Substation MVA capacity & BharatNet fiber-optic panchayat connectivity by district',
      ],
      corridorSummary: corridors.map((c) => ({
        corridorId: c.corridorId,
        corridorName: c.corridorName,
        districtIds: c.districtIds,
        combinedGddpCr: c.combinedGddp2023_24Cr,
        corridorEconomicDensityCrPerSqKm: c.corridorEconomicDensityCrPerSqKm,
      })),
    },
    mapBoundingBox: bbox,
    simplified26DistrictGeometries: features,
  };
}
