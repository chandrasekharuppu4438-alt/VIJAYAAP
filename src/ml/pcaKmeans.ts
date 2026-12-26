import type { ComputedDistrictAnalytics } from '../types/economic';
import {
  createSeededRng,
  euclideanDistance,
  extractDistrictFeatureDataset,
  fitStandardScaler,
  transformWithScaler,
} from './mlCore';

export interface PcaComponentSummary {
  component: string;
  eigenvalue: number;
  explainedVariancePct: number;
  cumulativeVariancePct: number;
  topLoadings: Array<{ feature: string; loading: number }>;
}

export interface KMeansKDiagnostic {
  k: number;
  silhouetteScore: number;
  daviesBouldinIndex: number;
  inertia: number;
}

export interface DistrictClusterPoint {
  districtId: string;
  districtName: string;
  region: string;
  pc1: number;
  pc2: number;
  pc3: number;
  clusterId: number;
  clusterLabel: string;
  silhouetteValue: number;
  deiScore: number;
  gddpCurrentCr: number;
}

export interface PcaKMeansResult {
  kSelected: number;
  components: PcaComponentSummary[];
  kDiagnostics: KMeansKDiagnostic[];
  activeSilhouette: number;
  activeDaviesBouldin: number;
  activeInertia: number;
  clusterSummaries: Array<{
    clusterId: number;
    label: string;
    count: number;
    meanDei: number;
    meanManufacturing: number;
    meanCrop: number;
  }>;
  points: DistrictClusterPoint[];
}

/**
 * Exact cyclic Jacobi eigendecomposition for symmetric real matrices (p x p).
 * Returns eigenvalues and corresponding column eigenvectors.
 */
function jacobiEigenSymmetric(matrix: number[][]): { eigenvalues: number[]; eigenvectors: number[][] } {
  const n = matrix.length;
  const A = matrix.map((r) => [...r]);
  const V: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );

  const maxSweeps = 60;
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let maxOffDiag = 0;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = A[p][q];
        if (Math.abs(apq) > maxOffDiag) maxOffDiag = Math.abs(apq);
        if (Math.abs(apq) < 1e-11) continue;

        const app = A[p][p];
        const aqq = A[q][q];
        const tau = (aqq - app) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        A[p][p] = app - t * apq;
        A[q][q] = aqq + t * apq;
        A[p][q] = 0;
        A[q][p] = 0;

        for (let r = 0; r < n; r++) {
          if (r === p || r === q) continue;
          const arp = A[r][p];
          const arq = A[r][q];
          A[r][p] = c * arp - s * arq;
          A[p][r] = A[r][p];
          A[r][q] = s * arp + c * arq;
          A[q][r] = A[r][q];
        }

        for (let r = 0; r < n; r++) {
          const vrp = V[r][p];
          const vrq = V[r][q];
          V[r][p] = c * vrp - s * vrq;
          V[r][q] = s * vrp + c * vrq;
        }
      }
    }
    if (maxOffDiag < 1e-10) break;
  }

  const pairs = Array.from({ length: n }, (_, i) => ({
    val: Math.max(0, A[i][i]),
    vec: V.map((row) => row[i]),
  })).sort((a, b) => b.val - a.val);

  // Enforce deterministic sign convention (largest-magnitude entry positive)
  for (const pair of pairs) {
    let maxIdx = 0;
    for (let i = 1; i < pair.vec.length; i++) {
      if (Math.abs(pair.vec[i]) > Math.abs(pair.vec[maxIdx])) maxIdx = i;
    }
    if (pair.vec[maxIdx] < 0) {
      for (let i = 0; i < pair.vec.length; i++) pair.vec[i] = -pair.vec[i];
    }
  }

  return {
    eigenvalues: pairs.map((p) => p.val),
    eigenvectors: pairs.map((p) => p.vec),
  };
}

function runKMeansPlusPlus(
  Z: number[][],
  k: number,
  seed: number
): { labels: number[]; centroids: number[][]; inertia: number } {
  const n = Z.length;
  const p = Z[0].length;
  const rng = createSeededRng(seed);

  let bestLabels = new Array<number>(n).fill(0);
  let bestCentroids: number[][] = [];
  let bestInertia = Number.POSITIVE_INFINITY;

  // 12 K-Means++ restarts for global optimum stability
  for (let restart = 0; restart < 12; restart++) {
    const centroids: number[][] = [];
    const firstIdx = Math.floor(rng() * n);
    centroids.push([...Z[firstIdx]]);

    while (centroids.length < k) {
      const distSq = Z.map((pt) => {
        let minD = Number.POSITIVE_INFINITY;
        for (const c of centroids) {
          const d = euclideanDistance(pt, c);
          if (d < minD) minD = d;
        }
        return minD * minD;
      });
      const sumDist = distSq.reduce((a, b) => a + b, 0);
      if (sumDist <= 1e-12) {
        centroids.push([...Z[Math.floor(rng() * n)]]);
        continue;
      }
      let target = rng() * sumDist;
      let chosen = n - 1;
      for (let i = 0; i < n; i++) {
        target -= distSq[i];
        if (target <= 0) {
          chosen = i;
          break;
        }
      }
      centroids.push([...Z[chosen]]);
    }

    const labels = new Array<number>(n).fill(0);
    for (let iter = 0; iter < 50; iter++) {
      let changed = false;
      for (let i = 0; i < n; i++) {
        let bestC = 0;
        let minD = Number.POSITIVE_INFINITY;
        for (let c = 0; c < k; c++) {
          const d = euclideanDistance(Z[i], centroids[c]);
          if (d < minD) {
            minD = d;
            bestC = c;
          }
        }
        if (labels[i] !== bestC) {
          labels[i] = bestC;
          changed = true;
        }
      }

      const sums = Array.from({ length: k }, () => new Array<number>(p).fill(0));
      const counts = new Array<number>(k).fill(0);
      for (let i = 0; i < n; i++) {
        const c = labels[i];
        counts[c]++;
        for (let j = 0; j < p; j++) sums[c][j] += Z[i][j];
      }

      for (let c = 0; c < k; c++) {
        if (counts[c] > 0) {
          for (let j = 0; j < p; j++) centroids[c][j] = sums[c][j] / counts[c];
        } else {
          centroids[c] = [...Z[Math.floor(rng() * n)]];
        }
      }

      if (!changed) break;
    }

    let inertia = 0;
    for (let i = 0; i < n; i++) {
      const d = euclideanDistance(Z[i], centroids[labels[i]]);
      inertia += d * d;
    }

    if (inertia < bestInertia) {
      bestInertia = inertia;
      bestLabels = [...labels];
      bestCentroids = centroids.map((c) => [...c]);
    }
  }

  return { labels: bestLabels, centroids: bestCentroids, inertia: bestInertia };
}

function computeClusteringMetrics(
  Z: number[][],
  labels: number[],
  centroids: number[][]
): { meanSilhouette: number; perPointSilhouette: number[]; daviesBouldin: number } {
  const n = Z.length;
  const k = centroids.length;

  const perPointSilhouette = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    const ci = labels[i];
    let aSum = 0;
    let aCount = 0;
    const bSums = new Array<number>(k).fill(0);
    const bCounts = new Array<number>(k).fill(0);

    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const d = euclideanDistance(Z[i], Z[j]);
      if (labels[j] === ci) {
        aSum += d;
        aCount++;
      } else {
        bSums[labels[j]] += d;
        bCounts[labels[j]]++;
      }
    }

    const aVal = aCount > 0 ? aSum / aCount : 0;
    let bVal = Number.POSITIVE_INFINITY;
    for (let c = 0; c < k; c++) {
      if (c === ci || bCounts[c] === 0) continue;
      const meanD = bSums[c] / bCounts[c];
      if (meanD < bVal) bVal = meanD;
    }

    if (aCount === 0 || !Number.isFinite(bVal)) {
      perPointSilhouette[i] = 0;
    } else {
      const denom = Math.max(aVal, bVal);
      perPointSilhouette[i] = denom > 1e-12 ? (bVal - aVal) / denom : 0;
    }
  }

  const meanSilhouette =
    perPointSilhouette.reduce((acc, v) => acc + v, 0) / Math.max(1, n);

  // Davies-Bouldin Index: average max_j!=i (S_i + S_j) / M_ij
  const scatters = new Array<number>(k).fill(0);
  const counts = new Array<number>(k).fill(0);
  for (let i = 0; i < n; i++) {
    const c = labels[i];
    scatters[c] += euclideanDistance(Z[i], centroids[c]);
    counts[c]++;
  }
  for (let c = 0; c < k; c++) {
    scatters[c] = counts[c] > 0 ? scatters[c] / counts[c] : 0;
  }

  let dbSum = 0;
  let validClusters = 0;
  for (let i = 0; i < k; i++) {
    if (counts[i] === 0) continue;
    let maxRatio = 0;
    for (let j = 0; j < k; j++) {
      if (i === j || counts[j] === 0) continue;
      const mij = euclideanDistance(centroids[i], centroids[j]);
      if (mij > 1e-12) {
        const ratio = (scatters[i] + scatters[j]) / mij;
        if (ratio > maxRatio) maxRatio = ratio;
      }
    }
    dbSum += maxRatio;
    validClusters++;
  }
  const daviesBouldin = validClusters > 0 ? dbSum / validClusters : 0;

  return { meanSilhouette, perPointSilhouette, daviesBouldin };
}

function assignClusterSemanticLabels(
  analytics: ComputedDistrictAnalytics[],
  labels: number[],
  k: number
): Map<number, string> {
  const stats = Array.from({ length: k }, (_, c) => {
    const members = analytics.filter((_, i) => labels[i] === c);
    const cnt = Math.max(1, members.length);
    return {
      c,
      count: members.length,
      meanDei: members.reduce((s, m) => s + m.deiScore, 0) / cnt,
      meanMfg: members.reduce((s, m) => s + m.district.manufacturingIndex, 0) / cnt,
      meanCrop: members.reduce((s, m) => s + m.district.cropProductivityScore, 0) / cnt,
      meanPort: members.reduce((s, m) => s + m.district.portRailAccessScore, 0) / cnt,
    };
  }).sort((a, b) => b.meanDei - a.meanDei);

  const labelMap = new Map<number, string>();
  const used = new Set<string>();

  stats.forEach((st, rankIdx) => {
    let label = `Cluster ${rankIdx + 1}`;
    if (rankIdx === 0 && st.meanPort >= 75) {
      label = 'Urban-Port Industrial Anchors';
    } else if (rankIdx === stats.length - 1 && st.meanDei < 55) {
      label = 'Priority Rural & Tribal Belt';
    } else if (st.meanCrop >= 84 && !used.has('High-Yield Delta Agro-Aqua')) {
      label = 'High-Yield Delta Agro-Aqua';
    } else if (st.meanMfg >= 72 && !used.has('Industrial & Energy Corridors')) {
      label = 'Industrial & Energy Corridors';
    } else if (!used.has('Balanced Transition Corridors')) {
      label = 'Balanced Transition Corridors';
    } else {
      label = `Emerging Agri-Services Tier ${rankIdx + 1}`;
    }
    used.add(label);
    labelMap.set(st.c, label);
  });

  return labelMap;
}

export function runPcaAndKMeans(
  analytics: ComputedDistrictAnalytics[],
  kSelected = 4,
  seed = 2026
): PcaKMeansResult {
  const clampedK = Math.max(3, Math.min(6, Math.round(kSelected)));
  const dataset = extractDistrictFeatureDataset(analytics);
  const scaler = fitStandardScaler(dataset.X);
  const Z = transformWithScaler(dataset.X, scaler);

  const n = Z.length;
  const p = Z[0].length;

  // Sample Covariance Matrix C = (1 / (n - 1)) Z^T Z
  const cov: number[][] = Array.from({ length: p }, () => new Array<number>(p).fill(0));
  for (let j1 = 0; j1 < p; j1++) {
    for (let j2 = j1; j2 < p; j2++) {
      let s = 0;
      for (let i = 0; i < n; i++) s += Z[i][j1] * Z[i][j2];
      const val = s / Math.max(1, n - 1);
      cov[j1][j2] = val;
      cov[j2][j1] = val;
    }
  }

  const { eigenvalues, eigenvectors } = jacobiEigenSymmetric(cov);
  const totalVar = eigenvalues.reduce((a, b) => a + b, 0) || 1;

  let cumulative = 0;
  const components: PcaComponentSummary[] = eigenvalues.slice(0, 5).map((ev, idx) => {
    const pct = (ev / totalVar) * 100;
    cumulative += pct;
    const vec = eigenvectors[idx];
    const topLoadings = vec
      .map((loading, fIdx) => ({
        feature: dataset.featureLabels[fIdx],
        loading: Number(loading.toFixed(3)),
      }))
      .sort((a, b) => Math.abs(b.loading) - Math.abs(a.loading))
      .slice(0, 4);
    return {
      component: `PC${idx + 1}`,
      eigenvalue: Number(ev.toFixed(3)),
      explainedVariancePct: Number(pct.toFixed(1)),
      cumulativeVariancePct: Number(Math.min(100, cumulative).toFixed(1)),
      topLoadings,
    };
  });

  // Project standardized features onto PC1, PC2, PC3
  const coords = Z.map((row) => [0, 1, 2].map((pcIdx) => {
    const vec = eigenvectors[pcIdx];
    let dot = 0;
    for (let j = 0; j < p; j++) dot += row[j] * vec[j];
    return Number(dot.toFixed(3));
  }));

  // Evaluate k = 3, 4, 5, 6 in standardized feature space
  const kDiagnostics: KMeansKDiagnostic[] = [];
  let selectedRun: {
    labels: number[];
    centroids: number[][];
    inertia: number;
    meanSilhouette: number;
    perPointSilhouette: number[];
    daviesBouldin: number;
  } | null = null;

  for (const k of [3, 4, 5, 6]) {
    const km = runKMeansPlusPlus(Z, k, seed + k * 13);
    const metrics = computeClusteringMetrics(Z, km.labels, km.centroids);
    kDiagnostics.push({
      k,
      silhouetteScore: Number(metrics.meanSilhouette.toFixed(3)),
      daviesBouldinIndex: Number(metrics.daviesBouldin.toFixed(3)),
      inertia: Number(km.inertia.toFixed(1)),
    });
    if (k === clampedK) {
      selectedRun = { ...km, ...metrics };
    }
  }

  const active = selectedRun!;

  // Canonicalize cluster IDs by descending mean DEI so colors stay intuitive
  const orderByDei = Array.from({ length: clampedK }, (_, c) => {
    const members = analytics.filter((_, i) => active.labels[i] === c);
    const meanDei = members.length
      ? members.reduce((s, m) => s + m.deiScore, 0) / members.length
      : 0;
    return { oldC: c, meanDei };
  }).sort((a, b) => b.meanDei - a.meanDei);

  const remap = new Map<number, number>();
  orderByDei.forEach((item, newIdx) => remap.set(item.oldC, newIdx));
  const canonicalLabels = active.labels.map((c) => remap.get(c) ?? 0);

  const labelMap = assignClusterSemanticLabels(analytics, canonicalLabels, clampedK);

  const clusterSummaries = Array.from({ length: clampedK }, (_, c) => {
    const members = analytics.filter((_, i) => canonicalLabels[i] === c);
    const cnt = Math.max(1, members.length);
    return {
      clusterId: c,
      label: labelMap.get(c) ?? `Cluster ${c + 1}`,
      count: members.length,
      meanDei: Number((members.reduce((s, m) => s + m.deiScore, 0) / cnt).toFixed(1)),
      meanManufacturing: Number(
        (members.reduce((s, m) => s + m.district.manufacturingIndex, 0) / cnt).toFixed(1)
      ),
      meanCrop: Number(
        (members.reduce((s, m) => s + m.district.cropProductivityScore, 0) / cnt).toFixed(1)
      ),
    };
  });

  const points: DistrictClusterPoint[] = analytics.map((item, idx) => ({
    districtId: item.district.id,
    districtName: item.district.name,
    region: item.district.region,
    pc1: coords[idx][0],
    pc2: coords[idx][1],
    pc3: coords[idx][2],
    clusterId: canonicalLabels[idx],
    clusterLabel: labelMap.get(canonicalLabels[idx]) ?? `Cluster ${canonicalLabels[idx] + 1}`,
    silhouetteValue: Number(active.perPointSilhouette[idx].toFixed(3)),
    deiScore: item.deiScore,
    gddpCurrentCr: item.district.gddpCurrentCr,
  }));

  return {
    kSelected: clampedK,
    components,
    kDiagnostics,
    activeSilhouette: Number(active.meanSilhouette.toFixed(3)),
    activeDaviesBouldin: Number(active.daviesBouldin.toFixed(3)),
    activeInertia: Number(active.inertia.toFixed(1)),
    clusterSummaries,
    points,
  };
}
