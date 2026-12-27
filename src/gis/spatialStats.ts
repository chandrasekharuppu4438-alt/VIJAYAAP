import { AP_DISTRICT_GEO } from '../data/apGeoJson';
import type { ComputedDistrictAnalytics } from '../types/economic';
import { runSpatialDiagnostics } from './spatialDiagnostics';
import {
  benjaminiHochbergAdjust,
  computePseudoPValue,
  createSpatialRng,
  shuffleInPlace,
} from './spatialSignificance';
import type {
  DistrictEconomicMetricKey,
  GetisOrdGiStarResult,
  GetisOrdGiStarUnitResult,
  GlobalMoranResult,
  HotspotType,
  LisaClusterType,
  LocalMoranResult,
  LocalMoranUnitResult,
  SpatialPointInput,
  SpatialWeightsMatrix,
} from './spatialStatsTypes';

const DEFAULT_PERMUTATIONS = 499;
const DEFAULT_SEED = 2026;
const DEFAULT_ALPHA = 0.05;

function buildStandardLimitations(n: number, weights: SpatialWeightsMatrix): string[] {
  const limits: string[] = [
    weights.distanceNote,
    'Permutation pseudo p-values depend on the selected spatial weights and permutation count.',
  ];
  if (n <= 30) {
    limits.push(
      `Small sample size (N=${n} districts) limits statistical power; treat results as exploratory spatial diagnostics rather than confirmatory policy proof.`
    );
  }
  if (weights.islands.length > 0) {
    limits.push(`Isolated spatial units with zero neighbours: ${weights.islands.join(', ')}.`);
  }
  if (!weights.isConnected) {
    limits.push(`Spatial graph has ${weights.connectedComponents.length} disconnected components.`);
  }
  return limits;
}

function computeRawMoranI(values: number[], weights: number[][], s0: number): number {
  const n = values.length;
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const dev = values.map((v) => v - mean);
  const denom = dev.reduce((s, d) => s + d * d, 0);
  if (denom <= 1e-12 || s0 <= 0) return 0;

  let num = 0;
  for (let i = 0; i < n; i++) {
    const di = dev[i];
    if (di === 0) continue;
    const row = weights[i];
    let lag = 0;
    for (let j = 0; j < n; j++) {
      if (row[j] !== 0) lag += row[j] * dev[j];
    }
    num += di * lag;
  }
  return (n / s0) * (num / denom);
}

/**
 * Cliff & Ord (1981) randomization-assumption variance of Global Moran's I.
 */
function computeMoranRandomizationVariance(
  values: number[],
  weights: number[][],
  s0: number
): number | null {
  const n = values.length;
  if (n < 4 || s0 <= 0) return null;
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const dev = values.map((v) => v - mean);
  const m2 = dev.reduce((s, d) => s + d * d, 0) / n;
  if (m2 <= 1e-12) return null;
  const m4 = dev.reduce((s, d) => s + d ** 4, 0) / n;
  const b2 = m4 / (m2 * m2);

  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < n; i++) {
    let rowSum = 0;
    let colSum = 0;
    for (let j = 0; j < n; j++) {
      const wij = weights[i][j];
      const wji = weights[j][i];
      s1 += (wij + wji) ** 2;
      rowSum += wij;
      colSum += wji;
    }
    s2 += (rowSum + colSum) ** 2;
  }
  s1 *= 0.5;

  const s0Sq = s0 * s0;
  const num =
    n * ((n * n - 3 * n + 3) * s1 - n * s2 + 3 * s0Sq) -
    b2 * ((n * n - n) * s1 - 2 * n * s2 + 6 * s0Sq);
  const den = (n - 1) * (n - 2) * (n - 3) * s0Sq;
  if (den <= 0) return null;
  const ei = -1 / (n - 1);
  const eI2 = num / den;
  const variance = eI2 - ei * ei;
  return variance > 0 ? variance : null;
}

export function computeGlobalMoransI(
  ids: string[],
  values: number[],
  weightsMatrix: SpatialWeightsMatrix,
  options: { permutations?: number; seed?: number } = {}
): GlobalMoranResult {
  const permutations = Math.max(19, Math.min(9999, Math.floor(options.permutations ?? DEFAULT_PERMUTATIONS)));
  const seed = options.seed ?? DEFAULT_SEED;
  const diagnostics = runSpatialDiagnostics(ids, values, weightsMatrix);
  const limitations = buildStandardLimitations(values.length, weightsMatrix);

  if (!diagnostics.eligible) {
    return {
      eligible: false,
      moransI: null,
      expectedI: null,
      varianceNull: null,
      zScore: null,
      pseudoPValue: null,
      permutations,
      seed,
      n: values.length,
      s0: weightsMatrix.s0,
      method: weightsMatrix.method,
      sampleMean: diagnostics.sampleMean,
      sampleVariance: diagnostics.sampleVariance,
      interpretation: `Ineligible: ${diagnostics.failureReasons.join(' ')}`,
      limitations,
      diagnostics,
    };
  }

  const n = values.length;
  const moransI = Number(computeRawMoranI(values, weightsMatrix.weights, weightsMatrix.s0).toFixed(6));
  const expectedI = Number((-1 / (n - 1)).toFixed(6));
  const varianceNull = computeMoranRandomizationVariance(values, weightsMatrix.weights, weightsMatrix.s0);
  const zScore =
    varianceNull !== null ? Number(((moransI - expectedI) / Math.sqrt(varianceNull)).toFixed(4)) : null;

  const rng = createSpatialRng(seed);
  const work = [...values];
  const simulated = new Array<number>(permutations);
  for (let p = 0; p < permutations; p++) {
    shuffleInPlace(work, rng);
    simulated[p] = computeRawMoranI(work, weightsMatrix.weights, weightsMatrix.s0);
  }
  const pseudoPValue = computePseudoPValue(moransI, simulated, 'two-sided');

  let interpretation = 'No significant global spatial autocorrelation detected (consistent with spatial randomness).';
  if (pseudoPValue <= DEFAULT_ALPHA) {
    interpretation =
      moransI > expectedI
        ? 'Exploratory positive spatial autocorrelation (similar values cluster spatially).'
        : 'Exploratory negative spatial autocorrelation (dissimilar values are adjacent).';
  }

  return {
    eligible: true,
    moransI,
    expectedI,
    varianceNull: varianceNull !== null ? Number(varianceNull.toFixed(8)) : null,
    zScore,
    pseudoPValue,
    permutations,
    seed,
    n,
    s0: Number(weightsMatrix.s0.toFixed(6)),
    method: weightsMatrix.method,
    sampleMean: Number(diagnostics.sampleMean.toFixed(4)),
    sampleVariance: Number(diagnostics.sampleVariance.toFixed(4)),
    interpretation,
    limitations,
    diagnostics,
  };
}

export function computeLocalMoransI(
  ids: string[],
  values: number[],
  weightsMatrix: SpatialWeightsMatrix,
  options: {
    permutations?: number;
    seed?: number;
    alpha?: number;
    useMultipleTestingCorrection?: boolean;
  } = {}
): LocalMoranResult {
  const permutations = Math.max(19, Math.min(9999, Math.floor(options.permutations ?? DEFAULT_PERMUTATIONS)));
  const seed = options.seed ?? DEFAULT_SEED;
  const alpha = options.alpha ?? DEFAULT_ALPHA;
  const useFdr = options.useMultipleTestingCorrection ?? true;
  const diagnostics = runSpatialDiagnostics(ids, values, weightsMatrix);
  const limitations = buildStandardLimitations(values.length, weightsMatrix);

  const emptyCounts: Record<LisaClusterType, number> = { HH: 0, LL: 0, HL: 0, LH: 0, NS: 0 };

  if (!diagnostics.eligible) {
    return {
      eligible: false,
      alpha,
      permutations,
      seed,
      multipleTestingMethod: useFdr ? 'benjamini-hochberg' : 'none',
      units: [],
      clusterCounts: emptyCounts,
      limitations,
      diagnostics,
    };
  }

  const n = values.length;
  const mean = diagnostics.sampleMean;
  const std = diagnostics.sampleStd;
  const z = values.map((v) => (v - mean) / std);
  const rng = createSpatialRng(seed + 101);

  const rawUnits: Omit<LocalMoranUnitResult, 'bhAdjustedPValue' | 'significant' | 'clusterType'>[] = [];
  const rawPValues: number[] = [];

  for (let i = 0; i < n; i++) {
    const row = weightsMatrix.weights[i];
    let lag = 0;
    for (let j = 0; j < n; j++) {
      if (i !== j && row[j] !== 0) lag += row[j] * z[j];
    }
    const localI = z[i] * lag;

    // Conditional permutation: hold z[i] fixed, permute other n-1 standardized values
    const others: number[] = [];
    for (let j = 0; j < n; j++) {
      if (j !== i) others.push(z[j]);
    }
    const simulated = new Array<number>(permutations);
    for (let p = 0; p < permutations; p++) {
      shuffleInPlace(others, rng);
      let permLag = 0;
      let oIdx = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        if (row[j] !== 0) permLag += row[j] * others[oIdx];
        oIdx++;
      }
      simulated[p] = z[i] * permLag;
    }
    const pseudoP = computePseudoPValue(localI, simulated, 'two-sided');
    rawPValues.push(pseudoP);
    rawUnits.push({
      id: ids[i],
      value: values[i],
      zValue: Number(z[i].toFixed(4)),
      spatialLag: Number(lag.toFixed(4)),
      localI: Number(localI.toFixed(4)),
      pseudoPValue: pseudoP,
    });
  }

  const adjustedPValues = useFdr ? benjaminiHochbergAdjust(rawPValues) : [...rawPValues];
  const clusterCounts: Record<LisaClusterType, number> = { HH: 0, LL: 0, HL: 0, LH: 0, NS: 0 };

  const units: LocalMoranUnitResult[] = rawUnits.map((u, idx) => {
    const bhP = adjustedPValues[idx];
    const effectiveP = useFdr ? bhP : u.pseudoPValue;
    const significant = effectiveP <= alpha;
    let clusterType: LisaClusterType = 'NS';
    if (significant) {
      if (u.zValue >= 0 && u.spatialLag >= 0) clusterType = 'HH';
      else if (u.zValue < 0 && u.spatialLag < 0) clusterType = 'LL';
      else if (u.zValue >= 0 && u.spatialLag < 0) clusterType = 'HL';
      else clusterType = 'LH';
    }
    clusterCounts[clusterType]++;
    return {
      ...u,
      bhAdjustedPValue: bhP,
      significant,
      clusterType,
    };
  });

  return {
    eligible: true,
    alpha,
    permutations,
    seed,
    multipleTestingMethod: useFdr ? 'benjamini-hochberg' : 'none',
    units,
    clusterCounts,
    limitations,
    diagnostics,
  };
}

/**
 * Computes Getis-Ord Gi* hotspot/coldspot statistics with explicit self-weight (w_ii > 0).
 * Distinct from Getis-Ord Gi, which excludes the focal unit i from its own local sum.
 */
export function computeGetisOrdGiStar(
  ids: string[],
  values: number[],
  weightsMatrix: SpatialWeightsMatrix,
  options: {
    permutations?: number;
    seed?: number;
    alpha?: number;
    useMultipleTestingCorrection?: boolean;
  } = {}
): GetisOrdGiStarResult {
  const permutations = Math.max(19, Math.min(9999, Math.floor(options.permutations ?? DEFAULT_PERMUTATIONS)));
  const seed = options.seed ?? DEFAULT_SEED;
  const alpha = options.alpha ?? DEFAULT_ALPHA;
  const useFdr = options.useMultipleTestingCorrection ?? true;
  const diagnostics = runSpatialDiagnostics(ids, values, weightsMatrix);
  const limitations = buildStandardLimitations(values.length, weightsMatrix);

  const assumptions =
    'Getis-Ord Gi* includes focal unit self-weight (w_ii > 0), unlike Gi which excludes i. Uses sample mean/std and conditional permutation p-values.';

  if (!diagnostics.eligible) {
    return {
      eligible: false,
      alpha,
      permutations,
      seed,
      multipleTestingMethod: useFdr ? 'benjamini-hochberg' : 'none',
      units: [],
      hotspotCount: 0,
      coldspotCount: 0,
      nonSignificantCount: 0,
      assumptions,
      limitations,
      diagnostics,
    };
  }

  const n = values.length;
  const mean = diagnostics.sampleMean;
  const std = diagnostics.sampleStd;
  const rng = createSpatialRng(seed + 202);

  // Build Gi* weight rows ensuring self-weight w_ii > 0
  const giWeights = weightsMatrix.weights.map((row, i) => {
    const copy = [...row];
    if (copy[i] <= 0) {
      const nonZero = copy.filter((w) => w > 0);
      copy[i] = nonZero.length > 0 ? nonZero.reduce((s, w) => s + w, 0) / nonZero.length : 1;
    }
    return copy;
  });

  const computeRowGiStarZ = (vals: number[], row: number[]): { localSum: number; z: number } => {
    let localSum = 0;
    let sumW = 0;
    let sumWSq = 0;
    for (let j = 0; j < n; j++) {
      const w = row[j];
      localSum += w * vals[j];
      sumW += w;
      sumWSq += w * w;
    }
    const denomInner = (n * sumWSq - sumW * sumW) / Math.max(1, n - 1);
    const denom = std * Math.sqrt(Math.max(0, denomInner));
    const z = denom > 1e-12 ? (localSum - mean * sumW) / denom : 0;
    return { localSum, z };
  };

  const rawUnits: Omit<GetisOrdGiStarUnitResult, 'bhAdjustedPValue' | 'significant' | 'hotspotType'>[] = [];
  const rawPValues: number[] = [];

  for (let i = 0; i < n; i++) {
    const row = giWeights[i];
    const { localSum, z } = computeRowGiStarZ(values, row);

    const work = [...values];
    const simulated = new Array<number>(permutations);
    for (let p = 0; p < permutations; p++) {
      shuffleInPlace(work, rng);
      simulated[p] = computeRowGiStarZ(work, row).z;
    }
    const pseudoP = computePseudoPValue(z, simulated, 'two-sided');
    rawPValues.push(pseudoP);
    rawUnits.push({
      id: ids[i],
      value: values[i],
      localSum: Number(localSum.toFixed(4)),
      giStarZScore: Number(z.toFixed(4)),
      pseudoPValue: pseudoP,
      selfWeight: Number(row[i].toFixed(6)),
    });
  }

  const adjustedPValues = useFdr ? benjaminiHochbergAdjust(rawPValues) : [...rawPValues];
  let hotspotCount = 0;
  let coldspotCount = 0;
  let nonSignificantCount = 0;

  const units: GetisOrdGiStarUnitResult[] = rawUnits.map((u, idx) => {
    const bhP = adjustedPValues[idx];
    const effectiveP = useFdr ? bhP : u.pseudoPValue;
    const significant = effectiveP <= alpha;
    let hotspotType: HotspotType = 'NS';
    if (significant) {
      if (u.giStarZScore > 0) {
        hotspotType = 'Hotspot';
        hotspotCount++;
      } else if (u.giStarZScore < 0) {
        hotspotType = 'Coldspot';
        coldspotCount++;
      } else {
        nonSignificantCount++;
      }
    } else {
      nonSignificantCount++;
    }
    return {
      ...u,
      bhAdjustedPValue: bhP,
      significant,
      hotspotType,
    };
  });

  return {
    eligible: true,
    alpha,
    permutations,
    seed,
    multipleTestingMethod: useFdr ? 'benjamini-hochberg' : 'none',
    units,
    hotspotCount,
    coldspotCount,
    nonSignificantCount,
    assumptions,
    limitations,
    diagnostics,
  };
}

export function extractDistrictIndicatorSeries(
  analytics: ComputedDistrictAnalytics[],
  metric: DistrictEconomicMetricKey
): {
  ids: string[];
  values: number[];
  points: SpatialPointInput[];
  provenanceNote: string;
} {
  const ids: string[] = [];
  const values: number[] = [];
  const points: SpatialPointInput[] = [];

  for (const a of analytics) {
    const geo = AP_DISTRICT_GEO[a.district.id];
    if (!geo) continue;
    ids.push(a.district.id);
    points.push({ id: a.district.id, lat: geo.latLng[0], lng: geo.latLng[1] });

    switch (metric) {
      case 'dei':
        values.push(a.deiScore);
        break;
      case 'gddp':
        values.push(a.district.gddpCurrentCr);
        break;
      case 'nddp':
        values.push(a.district.nddpCurrentCr);
        break;
      case 'pci':
        values.push(a.district.perCapitaIncomeRs);
        break;
      case 'agriculture':
        values.push(a.district.agricultureSharePct);
        break;
      case 'livestock':
        values.push(a.district.livestockDensityIndex);
        break;
      case 'accessibility':
        values.push(a.accessibilityScore);
        break;
      case 'investment':
        values.push(a.dimScores.infrastructure);
        break;
      case 'risk':
        values.push(a.compositeRiskScore);
        break;
    }
  }

  return {
    ids,
    values,
    points,
    provenanceNote:
      'Derived from 2024–25 illustrative baseline (N=26 districts); statistical power is limited until official AP DES panel datasets are ingested.',
  };
}
