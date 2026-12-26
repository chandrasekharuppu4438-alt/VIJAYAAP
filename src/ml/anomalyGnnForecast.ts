import type { ComputedDistrictAnalytics, DistrictRecord } from '../types/economic';
import {
  createSeededRng,
  extractDistrictFeatureDataset,
  fitStandardScaler,
  transformWithScaler,
} from './mlCore';

/* ============================================================================
 * 1. GENUINE ISOLATION FOREST (Liu, Ting & Zhou 2008)
 * ============================================================================ */

interface ITreeNode {
  isLeaf: boolean;
  size: number;
  splitFeature?: number;
  splitValue?: number;
  left?: ITreeNode;
  right?: ITreeNode;
}

function harmonicAdjustment(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  // Euler-Mascheroni constant gamma ≈ 0.5772156649
  return 2 * (Math.log(n - 1) + 0.5772156649) - (2 * (n - 1)) / n;
}

function buildIsolationTree(
  X: number[][],
  indices: number[],
  depth: number,
  maxDepth: number,
  rng: () => number
): ITreeNode {
  if (depth >= maxDepth || indices.length <= 1) {
    return { isLeaf: true, size: indices.length };
  }

  const p = X[0].length;
  const featureIdx = Math.floor(rng() * p);
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  for (const idx of indices) {
    const v = X[idx][featureIdx];
    if (v < minVal) minVal = v;
    if (v > maxVal) maxVal = v;
  }

  if (Math.abs(maxVal - minVal) < 1e-9) {
    return { isLeaf: true, size: indices.length };
  }

  const splitValue = minVal + rng() * (maxVal - minVal);
  const leftIdx: number[] = [];
  const rightIdx: number[] = [];
  for (const idx of indices) {
    if (X[idx][featureIdx] < splitValue) leftIdx.push(idx);
    else rightIdx.push(idx);
  }

  if (leftIdx.length === 0 || rightIdx.length === 0) {
    return { isLeaf: true, size: indices.length };
  }

  return {
    isLeaf: false,
    size: indices.length,
    splitFeature: featureIdx,
    splitValue,
    left: buildIsolationTree(X, leftIdx, depth + 1, maxDepth, rng),
    right: buildIsolationTree(X, rightIdx, depth + 1, maxDepth, rng),
  };
}

function pathLength(node: ITreeNode, x: number[], currentDepth = 0): number {
  if (node.isLeaf || node.splitFeature === undefined || node.splitValue === undefined) {
    return currentDepth + harmonicAdjustment(node.size);
  }
  if (x[node.splitFeature] < node.splitValue) {
    return pathLength(node.left!, x, currentDepth + 1);
  }
  return pathLength(node.right!, x, currentDepth + 1);
}

export interface IsolationForestDistrictScore {
  districtId: string;
  districtName: string;
  anomalyScore: number; // s(x, n) in (0, 1); closer to 1 => structural outlier
  avgPathLength: number;
  isOutlier: boolean;
  driverFeature: string;
  driverZScore: number;
}

export interface IsolationForestResult {
  nTrees: number;
  subsampleSize: number;
  threshold: number;
  outlierCount: number;
  scoresByDistrict: Record<string, IsolationForestDistrictScore>;
  rankedScores: IsolationForestDistrictScore[];
}

export function runIsolationForest(
  analytics: ComputedDistrictAnalytics[],
  nTrees = 64,
  seed = 2026
): IsolationForestResult {
  const ds = extractDistrictFeatureDataset(analytics);
  const scaler = fitStandardScaler(ds.X);
  const Z = transformWithScaler(ds.X, scaler);
  const n = Z.length;
  const subsampleSize = Math.min(16, n);
  const maxDepth = Math.ceil(Math.log2(subsampleSize));
  const cN = harmonicAdjustment(subsampleSize);
  const rng = createSeededRng(seed + 313);

  const trees: ITreeNode[] = [];
  for (let t = 0; t < nTrees; t++) {
    const pool = Array.from({ length: n }, (_, i) => i);
    for (let i = 0; i < subsampleSize; i++) {
      const j = i + Math.floor(rng() * (n - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    trees.push(buildIsolationTree(Z, pool.slice(0, subsampleSize), 0, maxDepth, rng));
  }

  const threshold = 0.56;
  const scoresByDistrict: Record<string, IsolationForestDistrictScore> = {};
  const rankedScores: IsolationForestDistrictScore[] = [];

  for (let i = 0; i < n; i++) {
    let sumLen = 0;
    for (const tree of trees) sumLen += pathLength(tree, Z[i], 0);
    const avgLen = sumLen / trees.length;
    const score = Math.pow(2, -avgLen / Math.max(1e-6, cN));

    // Identify strongest standardized feature deviation explaining isolation depth
    let maxAbsZ = -1;
    let driverIdx = 0;
    for (let j = 0; j < Z[i].length; j++) {
      if (Math.abs(Z[i][j]) > maxAbsZ) {
        maxAbsZ = Math.abs(Z[i][j]);
        driverIdx = j;
      }
    }

    const entry: IsolationForestDistrictScore = {
      districtId: ds.districtIds[i],
      districtName: ds.districtNames[i],
      anomalyScore: Number(score.toFixed(4)),
      avgPathLength: Number(avgLen.toFixed(2)),
      isOutlier: score >= threshold,
      driverFeature: ds.featureLabels[driverIdx],
      driverZScore: Number(Z[i][driverIdx].toFixed(2)),
    };
    scoresByDistrict[entry.districtId] = entry;
    rankedScores.push(entry);
  }

  rankedScores.sort((a, b) => b.anomalyScore - a.anomalyScore);

  return {
    nTrees,
    subsampleSize,
    threshold,
    outlierCount: rankedScores.filter((r) => r.isOutlier).length,
    scoresByDistrict,
    rankedScores,
  };
}

/* ============================================================================
 * 2. WALK-FORWARD STATISTICAL FORECASTING (Holt's Damped Trend ETS vs Drift)
 * ============================================================================ */

export interface EtsBacktestPoint {
  year: number;
  actualCr: number;
  predictedCr: number;
  errorCr: number;
  absPctError: number;
}

export interface EtsForecastPoint {
  year: number;
  type: 'historical' | 'forecast';
  actualCr?: number;
  forecastCr: number;
  lower80Cr: number;
  upper80Cr: number;
  lower95Cr: number;
  upper95Cr: number;
}

export interface DistrictEtsForecastResult {
  districtId: string;
  districtName: string;
  modelName: string;
  alpha: number;
  beta: number;
  phi: number;
  backtestMaeCr: number;
  backtestRmseCr: number;
  backtestMapePct: number;
  naiveDriftMapePct: number;
  residualStdCr: number;
  backtestPoints: EtsBacktestPoint[];
  series: EtsForecastPoint[];
}

function fitHoltDampedEts(
  values: number[],
  alpha: number,
  beta: number,
  phi: number
): { level: number; trend: number; fitted: number[]; sse: number } {
  const n = values.length;
  let level = values[0];
  let trend = n > 1 ? values[1] - values[0] : 0;
  const fitted: number[] = [values[0]];
  let sse = 0;

  for (let t = 1; t < n; t++) {
    const pred = level + phi * trend;
    fitted.push(pred);
    const err = values[t] - pred;
    sse += err * err;

    const prevLevel = level;
    level = alpha * values[t] + (1 - alpha) * (prevLevel + phi * trend);
    trend = beta * (level - prevLevel) + (1 - beta) * phi * trend;
  }

  return { level, trend, fitted, sse };
}

function gridSearchHoltEts(values: number[]): { alpha: number; beta: number; phi: number } {
  let best = { alpha: 0.65, beta: 0.35, phi: 0.92, sse: Number.POSITIVE_INFINITY };
  for (const alpha of [0.35, 0.55, 0.75, 0.9]) {
    for (const beta of [0.15, 0.35, 0.55]) {
      for (const phi of [0.85, 0.92, 0.98]) {
        const res = fitHoltDampedEts(values, alpha, beta, phi);
        if (res.sse < best.sse) {
          best = { alpha, beta, phi, sse: res.sse };
        }
      }
    }
  }
  return { alpha: best.alpha, beta: best.beta, phi: best.phi };
}

export function runDistrictEtsWalkForward(
  district: DistrictRecord,
  horizonYears = 5
): DistrictEtsForecastResult {
  const hSteps = Math.max(3, Math.min(10, Math.round(horizonYears)));
  const history = [...district.history].sort((a, b) => a.year - b.year);
  const values = history.map((pt) => pt.gddpCurrentCr);
  const years = history.map((pt) => pt.year);

  // Expanding-window walk-forward backtest (train 0..t -> forecast t+1 for t = 2..n-2)
  const backtestPoints: EtsBacktestPoint[] = [];
  let naivePctErrSum = 0;

  for (let t = 2; t < values.length - 1; t++) {
    const trainSlice = values.slice(0, t + 1);
    const params = gridSearchHoltEts(trainSlice);
    const fit = fitHoltDampedEts(trainSlice, params.alpha, params.beta, params.phi);
    const predNext = fit.level + params.phi * fit.trend;
    const actualNext = values[t + 1];
    const error = actualNext - predNext;
    const ape = (Math.abs(error) / Math.max(1, actualNext)) * 100;

    // Naive linear drift baseline
    const avgDrift = (trainSlice[trainSlice.length - 1] - trainSlice[0]) / Math.max(1, trainSlice.length - 1);
    const naivePred = trainSlice[trainSlice.length - 1] + avgDrift;
    naivePctErrSum += (Math.abs(actualNext - naivePred) / Math.max(1, actualNext)) * 100;

    backtestPoints.push({
      year: years[t + 1],
      actualCr: actualNext,
      predictedCr: Math.round(predNext),
      errorCr: Math.round(error),
      absPctError: Number(ape.toFixed(2)),
    });
  }

  const btCount = Math.max(1, backtestPoints.length);
  const mae = backtestPoints.reduce((s, b) => s + Math.abs(b.errorCr), 0) / btCount;
  const rmse = Math.sqrt(backtestPoints.reduce((s, b) => s + b.errorCr * b.errorCr, 0) / btCount);
  const mape = backtestPoints.reduce((s, b) => s + b.absPctError, 0) / btCount;
  const naiveMape = naivePctErrSum / btCount;

  // Full-series ETS fit for forward forecast
  const finalParams = gridSearchHoltEts(values);
  const finalFit = fitHoltDampedEts(values, finalParams.alpha, finalParams.beta, finalParams.phi);
  const residualStd = Math.max(rmse, values[values.length - 1] * 0.015);

  const series: EtsForecastPoint[] = history.map((pt, idx) => ({
    year: pt.year,
    type: 'historical',
    actualCr: pt.gddpCurrentCr,
    forecastCr: Math.round(finalFit.fitted[idx]),
    lower80Cr: pt.gddpCurrentCr,
    upper80Cr: pt.gddpCurrentCr,
    lower95Cr: pt.gddpCurrentCr,
    upper95Cr: pt.gddpCurrentCr,
  }));

  const lastYear = years[years.length - 1];
  let phiSum = 0;
  for (let h = 1; h <= hSteps; h++) {
    phiSum += Math.pow(finalParams.phi, h);
    const pointForecast = finalFit.level + phiSum * finalFit.trend;
    const horizonSigma = residualStd * Math.sqrt(h);
    series.push({
      year: lastYear + h,
      type: 'forecast',
      forecastCr: Math.round(pointForecast),
      lower80Cr: Math.max(100, Math.round(pointForecast - 1.282 * horizonSigma)),
      upper80Cr: Math.round(pointForecast + 1.282 * horizonSigma),
      lower95Cr: Math.max(100, Math.round(pointForecast - 1.96 * horizonSigma)),
      upper95Cr: Math.round(pointForecast + 1.96 * horizonSigma),
    });
  }

  return {
    districtId: district.id,
    districtName: district.name,
    modelName: "Holt's Damped-Trend ETS (A,Ad,N)",
    alpha: finalParams.alpha,
    beta: finalParams.beta,
    phi: finalParams.phi,
    backtestMaeCr: Math.round(mae),
    backtestRmseCr: Math.round(rmse),
    backtestMapePct: Number(mape.toFixed(2)),
    naiveDriftMapePct: Number(naiveMape.toFixed(2)),
    residualStdCr: Math.round(residualStd),
    backtestPoints,
    series,
  };
}

/* ============================================================================
 * 3. SPATIAL GRAPH CONVOLUTIONAL NETWORK (2-Layer Kipf & Welling GCN)
 *    Benchmarked against Non-Spatial 2-Layer MLP Baseline (A = I)
 * ============================================================================ */

function buildNormalizedAdjacency(analytics: ComputedDistrictAnalytics[]): number[][] {
  const n = analytics.length;
  const idToIdx = new Map(analytics.map((a, i) => [a.district.id, i]));
  const A: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  for (let i = 0; i < n; i++) {
    A[i][i] = 1; // Self-loop (A + I)
    for (const nbrId of analytics[i].district.neighbors) {
      const j = idToIdx.get(nbrId);
      if (j !== undefined) {
        A[i][j] = 1;
        A[j][i] = 1;
      }
    }
  }

  const degInvSqrt = A.map((row) => {
    const deg = row.reduce((s, v) => s + v, 0);
    return deg > 0 ? 1 / Math.sqrt(deg) : 0;
  });

  const ANorm: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      ANorm[i][j] = degInvSqrt[i] * A[i][j] * degInvSqrt[j];
    }
  }
  return ANorm;
}

function matMul(A: number[][], B: number[][]): number[][] {
  const m = A.length;
  const k = A[0].length;
  const n = B[0].length;
  const out: number[][] = Array.from({ length: m }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < m; i++) {
    for (let r = 0; r < k; r++) {
      const air = A[i][r];
      if (air === 0) continue;
      for (let j = 0; j < n; j++) out[i][j] += air * B[r][j];
    }
  }
  return out;
}

function matTranspose(A: number[][]): number[][] {
  const m = A.length;
  const n = A[0].length;
  const out: number[][] = Array.from({ length: n }, () => new Array<number>(m).fill(0));
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) out[j][i] = A[i][j];
  }
  return out;
}

function trainTwoLayerGraphNet(
  A: number[][],
  X: number[][],
  y: number[],
  trainMask: boolean[],
  hiddenDim: number,
  epochs: number,
  lr: number,
  l2: number,
  seed: number
): number[] {
  const n = X.length;
  const p = X[0].length;
  const rng = createSeededRng(seed);

  const scale1 = Math.sqrt(2 / (p + hiddenDim));
  const W1: number[][] = Array.from({ length: p }, () =>
    Array.from({ length: hiddenDim }, () => (rng() * 2 - 1) * scale1)
  );
  const b1 = new Array<number>(hiddenDim).fill(0);

  const scale2 = Math.sqrt(2 / (hiddenDim + 1));
  const W2: number[][] = Array.from({ length: hiddenDim }, () => [(rng() * 2 - 1) * scale2]);
  const b2 = [0];

  const AX = matMul(A, X);
  const AT = matTranspose(A);
  const trainCount = trainMask.filter(Boolean).length || 1;

  for (let ep = 0; ep < epochs; ep++) {
    // Layer 1: Z1 = A X W1 + b1, H1 = ReLU(Z1)
    const Z1 = matMul(AX, W1);
    const H1: number[][] = Z1.map((row) =>
      row.map((val, h) => {
        const z = val + b1[h];
        return z > 0 ? z : 0.05 * z; // LeakyReLU prevents dead units on small graphs
      })
    );

    // Layer 2: AH1 = A H1, Yhat = AH1 W2 + b2
    const AH1 = matMul(A, H1);
    const yhat = AH1.map((row) => {
      let s = b2[0];
      for (let h = 0; h < hiddenDim; h++) s += row[h] * W2[h][0];
      return s;
    });

    // Masked MSE gradient on training nodes only (strict transductive split)
    const dYhat = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      if (trainMask[i]) {
        dYhat[i] = (2 / trainCount) * (yhat[i] - y[i]);
      }
    }

    // Gradients for W2, b2
    const dW2 = new Array<number>(hiddenDim).fill(0);
    let db2 = 0;
    for (let i = 0; i < n; i++) {
      db2 += dYhat[i];
      for (let h = 0; h < hiddenDim; h++) dW2[h] += AH1[i][h] * dYhat[i];
    }

    // Backprop through Layer 2 propagation A
    const dAH1: number[][] = Array.from({ length: n }, (_, i) =>
      Array.from({ length: hiddenDim }, (_, h) => dYhat[i] * W2[h][0])
    );
    const dH1 = matMul(AT, dAH1);

    // Backprop through LeakyReLU
    const dZ1: number[][] = dH1.map((row, i) =>
      row.map((g, h) => {
        const z = Z1[i][h] + b1[h];
        return g * (z > 0 ? 1 : 0.05);
      })
    );

    const AX_T = matTranspose(AX);
    const dW1 = matMul(AX_T, dZ1);
    const db1 = new Array<number>(hiddenDim).fill(0);
    for (let i = 0; i < n; i++) {
      for (let h = 0; h < hiddenDim; h++) db1[h] += dZ1[i][h];
    }

    // Gradient descent step with L2 weight decay
    for (let h = 0; h < hiddenDim; h++) {
      W2[h][0] -= lr * (dW2[h] + l2 * W2[h][0]);
      b1[h] -= lr * db1[h];
      for (let j = 0; j < p; j++) {
        W1[j][h] -= lr * (dW1[j][h] + l2 * W1[j][h]);
      }
    }
    b2[0] -= lr * db2;
  }

  // Final forward pass
  const Z1 = matMul(AX, W1);
  const H1 = Z1.map((row) =>
    row.map((val, h) => {
      const z = val + b1[h];
      return z > 0 ? z : 0.05 * z;
    })
  );
  const AH1 = matMul(A, H1);
  return AH1.map((row) => {
    let s = b2[0];
    for (let h = 0; h < hiddenDim; h++) s += row[h] * W2[h][0];
    return s;
  });
}

export interface SpatialGnnDistrictPrediction {
  districtId: string;
  districtName: string;
  actualGrowthPct: number;
  gcnPredictedGrowthPct: number;
  mlpPredictedGrowthPct: number;
  neighborSpilloverEffectPct: number;
  topNeighbors: Array<{ districtName: string; weight: number }>;
}

export interface SpatialGnnResult {
  architecture: string;
  targetVariable: string;
  cvFolds: number;
  graphNodes: number;
  graphEdges: number;
  gcnOofRmse: number;
  gcnOofMae: number;
  gcnOofR2: number;
  mlpBaselineOofRmse: number;
  mlpBaselineOofMae: number;
  mlpBaselineOofR2: number;
  rmseImprovementPct: number;
  predictions: SpatialGnnDistrictPrediction[];
}

export function runSpatialGnnBenchmark(
  analytics: ComputedDistrictAnalytics[],
  cvFolds = 4,
  seed = 2026
): SpatialGnnResult {
  const ds = extractDistrictFeatureDataset(analytics);
  const n = ds.X.length;
  const foldsCount = Math.max(3, Math.min(5, Math.round(cvFolds)));

  const ANorm = buildNormalizedAdjacency(analytics);
  const Identity: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );

  // Deterministic fold assignment
  const perm = Array.from({ length: n }, (_, i) => i);
  const rng = createSeededRng(seed + 701);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }

  const gcnOof = new Array<number>(n).fill(0);
  const mlpOof = new Array<number>(n).fill(0);

  for (let f = 0; f < foldsCount; f++) {
    const testIdx = perm.filter((_, pos) => pos % foldsCount === f);
    const testSet = new Set(testIdx);
    const trainMask = Array.from({ length: n }, (_, i) => !testSet.has(i));

    // Fit feature scaler and target standardization strictly on training nodes
    const trainXRaw = ds.X.filter((_, i) => trainMask[i]);
    const foldScaler = fitStandardScaler(trainXRaw);
    const XScaled = transformWithScaler(ds.X, foldScaler);

    const trainY = ds.yGrowth.filter((_, i) => trainMask[i]);
    const foldYMean = trainY.reduce((a, b) => a + b, 0) / Math.max(1, trainY.length);
    const foldYStd =
      Math.sqrt(
        trainY.reduce((s, v) => s + (v - foldYMean) ** 2, 0) / Math.max(1, trainY.length)
      ) || 1;
    const yNormFold = ds.yGrowth.map((v) => (v - foldYMean) / foldYStd);

    const gcnPredNorm = trainTwoLayerGraphNet(
      ANorm,
      XScaled,
      yNormFold,
      trainMask,
      8,
      220,
      0.025,
      0.02,
      seed + f * 17
    );
    const mlpPredNorm = trainTwoLayerGraphNet(
      Identity,
      XScaled,
      yNormFold,
      trainMask,
      8,
      220,
      0.025,
      0.02,
      seed + f * 17
    );

    for (const idx of testIdx) {
      gcnOof[idx] = gcnPredNorm[idx] * foldYStd + foldYMean;
      mlpOof[idx] = mlpPredNorm[idx] * foldYStd + foldYMean;
    }
  }

  const yMean = ds.yGrowth.reduce((a, b) => a + b, 0) / n;

  const evalMetrics = (preds: number[]) => {
    let ssRes = 0;
    let absErr = 0;
    let ssTot = 0;
    for (let i = 0; i < n; i++) {
      const err = ds.yGrowth[i] - preds[i];
      ssRes += err * err;
      absErr += Math.abs(err);
      ssTot += (ds.yGrowth[i] - yMean) ** 2;
    }
    return {
      rmse: Number(Math.sqrt(ssRes / n).toFixed(3)),
      mae: Number((absErr / n).toFixed(3)),
      r2: Number((1 - ssRes / Math.max(1e-9, ssTot)).toFixed(3)),
    };
  };

  const gcnM = evalMetrics(gcnOof);
  const mlpM = evalMetrics(mlpOof);
  const rmseImprovementPct = Number(
    (((mlpM.rmse - gcnM.rmse) / Math.max(1e-6, mlpM.rmse)) * 100).toFixed(1)
  );

  // Count unique undirected edges
  let undirectedEdges = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (ANorm[i][j] > 0) undirectedEdges++;
    }
  }

  const predictions: SpatialGnnDistrictPrediction[] = analytics.map((a, i) => {
    const topNeighbors: Array<{ districtName: string; weight: number }> = [];
    for (let j = 0; j < n; j++) {
      if (i !== j && ANorm[i][j] > 0) {
        topNeighbors.push({
          districtName: analytics[j].district.name,
          weight: Number(ANorm[i][j].toFixed(3)),
        });
      }
    }
    topNeighbors.sort((x, y) => y.weight - x.weight);

    return {
      districtId: a.district.id,
      districtName: a.district.name,
      actualGrowthPct: a.district.realGrowthPct,
      gcnPredictedGrowthPct: Number(gcnOof[i].toFixed(2)),
      mlpPredictedGrowthPct: Number(mlpOof[i].toFixed(2)),
      neighborSpilloverEffectPct: Number((gcnOof[i] - mlpOof[i]).toFixed(2)),
      topNeighbors: topNeighbors.slice(0, 4),
    };
  });

  return {
    architecture: '2-Layer Symmetric Normalized GCN (Ã = D⁻¹/²(A+I)D⁻¹/², LeakyReLU, L2=0.02)',
    targetVariable: 'Real Annual GDDP Growth Rate (%)',
    cvFolds: foldsCount,
    graphNodes: n,
    graphEdges: undirectedEdges,
    gcnOofRmse: gcnM.rmse,
    gcnOofMae: gcnM.mae,
    gcnOofR2: gcnM.r2,
    mlpBaselineOofRmse: mlpM.rmse,
    mlpBaselineOofMae: mlpM.mae,
    mlpBaselineOofR2: mlpM.r2,
    rmseImprovementPct,
    predictions,
  };
}
