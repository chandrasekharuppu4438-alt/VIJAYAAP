import type { ComputedDistrictAnalytics, DevelopmentClass } from '../types/economic';
import {
  createSeededRng,
  DEV_CLASSES,
  extractDistrictFeatureDataset,
  fitStandardScaler,
  transformWithScaler,
} from './mlCore';

interface RegTreeNode {
  isLeaf: boolean;
  value: number;
  featureIdx?: number;
  threshold?: number;
  left?: RegTreeNode;
  right?: RegTreeNode;
}

interface ClfTreeNode {
  isLeaf: boolean;
  probs: number[];
  featureIdx?: number;
  threshold?: number;
  left?: ClfTreeNode;
  right?: ClfTreeNode;
}

function fitRegressionTree(
  X: number[][],
  y: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  mtry: number,
  rng: () => number
): RegTreeNode {
  const n = indices.length;
  const mean = indices.reduce((s, idx) => s + y[idx], 0) / Math.max(1, n);
  if (depth >= maxDepth || n < minSamplesLeaf * 2) {
    return { isLeaf: true, value: mean };
  }

  const p = X[0].length;
  const allFeatures = Array.from({ length: p }, (_, i) => i);
  // Fisher-Yates partial shuffle for random subspace selection
  for (let i = 0; i < Math.min(mtry, p); i++) {
    const j = i + Math.floor(rng() * (p - i));
    [allFeatures[i], allFeatures[j]] = [allFeatures[j], allFeatures[i]];
  }
  const candidateFeatures = allFeatures.slice(0, Math.min(mtry, p));

  let parentVar = 0;
  for (const idx of indices) {
    const d = y[idx] - mean;
    parentVar += d * d;
  }
  if (parentVar < 1e-8) return { isLeaf: true, value: mean };

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const fIdx of candidateFeatures) {
    const sorted = [...indices].sort((a, b) => X[a][fIdx] - X[b][fIdx]);
    for (let splitPos = minSamplesLeaf; splitPos <= n - minSamplesLeaf; splitPos++) {
      const vLeft = X[sorted[splitPos - 1]][fIdx];
      const vRight = X[sorted[splitPos]][fIdx];
      if (Math.abs(vRight - vLeft) < 1e-9) continue;

      const leftIdx = sorted.slice(0, splitPos);
      const rightIdx = sorted.slice(splitPos);
      const lMean = leftIdx.reduce((s, id) => s + y[id], 0) / leftIdx.length;
      const rMean = rightIdx.reduce((s, id) => s + y[id], 0) / rightIdx.length;

      let lVar = 0;
      for (const id of leftIdx) lVar += (y[id] - lMean) ** 2;
      let rVar = 0;
      for (const id of rightIdx) rVar += (y[id] - rMean) ** 2;

      const gain = parentVar - (lVar + rVar);
      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = fIdx;
        bestThreshold = (vLeft + vRight) / 2;
        bestLeft = leftIdx;
        bestRight = rightIdx;
      }
    }
  }

  if (bestFeature === -1) {
    return { isLeaf: true, value: mean };
  }

  return {
    isLeaf: false,
    value: mean,
    featureIdx: bestFeature,
    threshold: bestThreshold,
    left: fitRegressionTree(X, y, bestLeft, depth + 1, maxDepth, minSamplesLeaf, mtry, rng),
    right: fitRegressionTree(X, y, bestRight, depth + 1, maxDepth, minSamplesLeaf, mtry, rng),
  };
}

function predictRegTree(node: RegTreeNode, x: number[]): number {
  let curr = node;
  while (!curr.isLeaf && curr.featureIdx !== undefined && curr.threshold !== undefined) {
    curr = x[curr.featureIdx] <= curr.threshold ? curr.left! : curr.right!;
  }
  return curr.value;
}

function giniImpurity(indices: number[], yClass: number[], numClasses: number): number {
  const n = indices.length;
  if (n === 0) return 0;
  const counts = new Array<number>(numClasses).fill(0);
  for (const idx of indices) counts[yClass[idx]]++;
  let sumSq = 0;
  for (const c of counts) {
    const p = c / n;
    sumSq += p * p;
  }
  return 1 - sumSq;
}

function fitClassificationTree(
  X: number[][],
  yClass: number[],
  indices: number[],
  numClasses: number,
  depth: number,
  maxDepth: number,
  minSamplesLeaf: number,
  mtry: number,
  rng: () => number
): ClfTreeNode {
  const n = indices.length;
  const counts = new Array<number>(numClasses).fill(0);
  for (const idx of indices) counts[yClass[idx]]++;
  const probs = counts.map((c) => c / Math.max(1, n));

  const parentGini = giniImpurity(indices, yClass, numClasses);
  if (depth >= maxDepth || n < minSamplesLeaf * 2 || parentGini < 1e-8) {
    return { isLeaf: true, probs };
  }

  const p = X[0].length;
  const allFeatures = Array.from({ length: p }, (_, i) => i);
  for (let i = 0; i < Math.min(mtry, p); i++) {
    const j = i + Math.floor(rng() * (p - i));
    [allFeatures[i], allFeatures[j]] = [allFeatures[j], allFeatures[i]];
  }
  const candidateFeatures = allFeatures.slice(0, Math.min(mtry, p));

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const fIdx of candidateFeatures) {
    const sorted = [...indices].sort((a, b) => X[a][fIdx] - X[b][fIdx]);
    for (let splitPos = minSamplesLeaf; splitPos <= n - minSamplesLeaf; splitPos++) {
      const vLeft = X[sorted[splitPos - 1]][fIdx];
      const vRight = X[sorted[splitPos]][fIdx];
      if (Math.abs(vRight - vLeft) < 1e-9) continue;

      const leftIdx = sorted.slice(0, splitPos);
      const rightIdx = sorted.slice(splitPos);
      const weightedGini =
        (leftIdx.length / n) * giniImpurity(leftIdx, yClass, numClasses) +
        (rightIdx.length / n) * giniImpurity(rightIdx, yClass, numClasses);
      const gain = parentGini - weightedGini;
      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = fIdx;
        bestThreshold = (vLeft + vRight) / 2;
        bestLeft = leftIdx;
        bestRight = rightIdx;
      }
    }
  }

  if (bestFeature === -1) return { isLeaf: true, probs };

  return {
    isLeaf: false,
    probs,
    featureIdx: bestFeature,
    threshold: bestThreshold,
    left: fitClassificationTree(
      X,
      yClass,
      bestLeft,
      numClasses,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      mtry,
      rng
    ),
    right: fitClassificationTree(
      X,
      yClass,
      bestRight,
      numClasses,
      depth + 1,
      maxDepth,
      minSamplesLeaf,
      mtry,
      rng
    ),
  };
}

function predictClfTree(node: ClfTreeNode, x: number[]): number[] {
  let curr = node;
  while (!curr.isLeaf && curr.featureIdx !== undefined && curr.threshold !== undefined) {
    curr = x[curr.featureIdx] <= curr.threshold ? curr.left! : curr.right!;
  }
  return curr.probs;
}

class RandomForestClassifier {
  private trees: ClfTreeNode[] = [];
  private numClasses = 4;

  fit(X: number[][], yClass: number[], nTrees = 36, seed = 42): void {
    const rng = createSeededRng(seed);
    const n = X.length;
    const mtry = Math.max(2, Math.floor(Math.sqrt(X[0].length)));
    this.trees = [];
    for (let t = 0; t < nTrees; t++) {
      const boot: number[] = [];
      for (let i = 0; i < n; i++) boot.push(Math.floor(rng() * n));
      this.trees.push(
        fitClassificationTree(X, yClass, boot, this.numClasses, 0, 4, 2, mtry, rng)
      );
    }
  }

  predictProba(x: number[]): number[] {
    const sums = new Array<number>(this.numClasses).fill(0);
    for (const tree of this.trees) {
      const p = predictClfTree(tree, x);
      for (let c = 0; c < this.numClasses; c++) sums[c] += p[c];
    }
    return sums.map((s) => s / Math.max(1, this.trees.length));
  }

  predict(x: number[]): number {
    const probs = this.predictProba(x);
    let bestC = 0;
    for (let c = 1; c < probs.length; c++) {
      if (probs[c] > probs[bestC]) bestC = c;
    }
    return bestC;
  }
}

/**
 * Multi-class Gradient Boosted Decision Trees (One-vs-Rest Softmax GBDT)
 * trained on negative log-likelihood gradients.
 */
class GradientBoostedClassifier {
  private initLogits: number[] = [];
  private stageTrees: ClfRegStage[] = [];
  private learningRate = 0.18;
  private numClasses = 4;

  fit(X: number[][], yClass: number[], nRounds = 24, seed = 101): void {
    const rng = createSeededRng(seed);
    const n = X.length;
    const p = X[0].length;
    const counts = new Array<number>(this.numClasses).fill(0);
    for (const c of yClass) counts[c]++;
    this.initLogits = counts.map((c) => Math.log((c + 0.5) / (n + 0.5 * this.numClasses)));

    const F: number[][] = Array.from({ length: n }, () => [...this.initLogits]);
    const allIdx = Array.from({ length: n }, (_, i) => i);
    this.stageTrees = [];

    for (let round = 0; round < nRounds; round++) {
      const classTrees: RegTreeNode[] = [];
      // Compute softmax probabilities
      const probs = F.map((logits) => {
        const maxL = Math.max(...logits);
        const exps = logits.map((l) => Math.exp(l - maxL));
        const sumE = exps.reduce((a, b) => a + b, 0);
        return exps.map((e) => e / sumE);
      });

      for (let c = 0; c < this.numClasses; c++) {
        const residuals = probs.map((pr, i) => (yClass[i] === c ? 1 : 0) - pr[c]);
        const tree = fitRegressionTree(X, residuals, allIdx, 0, 2, 2, Math.max(3, Math.floor(p * 0.7)), rng);
        classTrees.push(tree);
        for (let i = 0; i < n; i++) {
          F[i][c] += this.learningRate * predictRegTree(tree, X[i]);
        }
      }
      this.stageTrees.push({ classTrees });
    }
  }

  predictProba(x: number[]): number[] {
    const logits = [...this.initLogits];
    for (const stage of this.stageTrees) {
      for (let c = 0; c < this.numClasses; c++) {
        logits[c] += this.learningRate * predictRegTree(stage.classTrees[c], x);
      }
    }
    const maxL = Math.max(...logits);
    const exps = logits.map((l) => Math.exp(l - maxL));
    const sumE = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / sumE);
  }

  predict(x: number[]): number {
    const probs = this.predictProba(x);
    let bestC = 0;
    for (let c = 1; c < probs.length; c++) {
      if (probs[c] > probs[bestC]) bestC = c;
    }
    return bestC;
  }
}

interface ClfRegStage {
  classTrees: RegTreeNode[];
}

class RandomForestRegressor {
  private trees: RegTreeNode[] = [];

  fit(X: number[][], y: number[], nTrees = 40, seed = 77): void {
    const rng = createSeededRng(seed);
    const n = X.length;
    const mtry = Math.max(3, Math.floor(Math.sqrt(X[0].length)) + 1);
    this.trees = [];
    for (let t = 0; t < nTrees; t++) {
      const boot: number[] = [];
      for (let i = 0; i < n; i++) boot.push(Math.floor(rng() * n));
      this.trees.push(fitRegressionTree(X, y, boot, 0, 4, 2, mtry, rng));
    }
  }

  predict(x: number[]): number {
    let sum = 0;
    for (const t of this.trees) sum += predictRegTree(t, x);
    return sum / Math.max(1, this.trees.length);
  }
}

function buildStratifiedFolds(yClass: number[], folds: number, seed: number): number[][] {
  const rng = createSeededRng(seed);
  const byClass = new Map<number, number[]>();
  yClass.forEach((c, idx) => {
    const arr = byClass.get(c) ?? [];
    arr.push(idx);
    byClass.set(c, arr);
  });

  const foldBuckets: number[][] = Array.from({ length: folds }, () => []);
  let cursor = 0;
  for (const [, indices] of Array.from(byClass.entries()).sort((a, b) => a[0] - b[0])) {
    const shuffled = [...indices];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    for (const idx of shuffled) {
      foldBuckets[cursor % folds].push(idx);
      cursor++;
    }
  }
  return foldBuckets;
}

function computeClassificationMetrics(yTrue: number[], yPred: number[]) {
  const numClasses = DEV_CLASSES.length;
  const cm: number[][] = Array.from({ length: numClasses }, () => new Array<number>(numClasses).fill(0));
  let correct = 0;

  for (let i = 0; i < yTrue.length; i++) {
    cm[yTrue[i]][yPred[i]]++;
    if (yTrue[i] === yPred[i]) correct++;
  }

  let f1Sum = 0;
  let precSum = 0;
  let recSum = 0;
  let activeClasses = 0;

  for (let c = 0; c < numClasses; c++) {
    const tp = cm[c][c];
    const actual = cm[c].reduce((a, b) => a + b, 0);
    const predicted = cm.reduce((s, row) => s + row[c], 0);
    if (actual === 0) continue;
    activeClasses++;
    const prec = predicted > 0 ? tp / predicted : 0;
    const rec = actual > 0 ? tp / actual : 0;
    const f1 = prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0;
    precSum += prec;
    recSum += rec;
    f1Sum += f1;
  }

  return {
    accuracy: Number((correct / Math.max(1, yTrue.length)).toFixed(3)),
    macroF1: Number((f1Sum / Math.max(1, activeClasses)).toFixed(3)),
    macroPrecision: Number((precSum / Math.max(1, activeClasses)).toFixed(3)),
    macroRecall: Number((recSum / Math.max(1, activeClasses)).toFixed(3)),
    confusionMatrix: cm,
  };
}

export interface ClassifierModelCard {
  modelId: 'random_forest' | 'gbdt';
  name: string;
  hyperparameters: string;
  cvFolds: number;
  accuracy: number;
  macroF1: number;
  macroPrecision: number;
  macroRecall: number;
  confusionMatrix: number[][];
  outOfFoldPredictions: Array<{
    districtId: string;
    actualClass: DevelopmentClass;
    predictedClass: DevelopmentClass;
    confidencePct: number;
    correct: boolean;
  }>;
}

export interface DistrictShapExplanation {
  districtId: string;
  baseValuePhi0: number;
  predictedDei: number;
  actualDei: number;
  efficiencyResidual: number;
  contributions: Array<{
    featureKey: string;
    feature: string;
    rawValue: number;
    shapValue: number;
  }>;
}

export interface ClassificationAndShapResult {
  leakFreeFeatures: string[];
  cvFolds: number;
  models: ClassifierModelCard[];
  regressorCvRmse: number;
  regressorCvR2: number;
  globalShapImportance: Array<{
    featureKey: string;
    feature: string;
    meanAbsShap: number;
  }>;
  districtShap: Record<string, DistrictShapExplanation>;
}

/**
 * Computes Stratified K-Fold CV for Random Forest & Gradient Boosted Trees
 * plus Game-Theoretic Shapley Values (Monte Carlo permutation Shapley with exact
 * efficiency normalization on the trained Random Forest DEI Regressor).
 */
export function runClassificationAndShap(
  analytics: ComputedDistrictAnalytics[],
  cvFolds = 4,
  seed = 2026
): ClassificationAndShapResult {
  const foldsCount = Math.max(3, Math.min(5, Math.round(cvFolds)));
  const ds = extractDistrictFeatureDataset(analytics);
  const n = ds.X.length;
  const p = ds.X[0].length;
  const folds = buildStratifiedFolds(ds.yClassIdx, foldsCount, seed);

  const rfPreds = new Array<number>(n).fill(0);
  const rfConfs = new Array<number>(n).fill(0);
  const gbdtPreds = new Array<number>(n).fill(0);
  const gbdtConfs = new Array<number>(n).fill(0);
  const regOofPreds = new Array<number>(n).fill(0);

  for (let f = 0; f < foldsCount; f++) {
    const testSet = new Set(folds[f]);
    const trainIdx: number[] = [];
    const testIdx = folds[f];
    for (let i = 0; i < n; i++) {
      if (!testSet.has(i)) trainIdx.push(i);
    }

    const XTrainRaw = trainIdx.map((i) => ds.X[i]);
    const XTestRaw = testIdx.map((i) => ds.X[i]);
    // Fit scaler strictly on training fold to prevent leakage
    const foldScaler = fitStandardScaler(XTrainRaw);
    const XTrain = transformWithScaler(XTrainRaw, foldScaler);
    const XTest = transformWithScaler(XTestRaw, foldScaler);
    const yTrainClass = trainIdx.map((i) => ds.yClassIdx[i]);
    const yTrainDei = trainIdx.map((i) => ds.yDei[i]);

    const rf = new RandomForestClassifier();
    rf.fit(XTrain, yTrainClass, 36, seed + f * 31);

    const gbdt = new GradientBoostedClassifier();
    gbdt.fit(XTrain, yTrainClass, 24, seed + f * 47);

    const rfReg = new RandomForestRegressor();
    rfReg.fit(XTrain, yTrainDei, 40, seed + f * 59);

    testIdx.forEach((origIdx, localPos) => {
      const x = XTest[localPos];
      const rfProb = rf.predictProba(x);
      const rfBest = rf.predict(x);
      rfPreds[origIdx] = rfBest;
      rfConfs[origIdx] = Number((rfProb[rfBest] * 100).toFixed(1));

      const gbProb = gbdt.predictProba(x);
      const gbBest = gbdt.predict(x);
      gbdtPreds[origIdx] = gbBest;
      gbdtConfs[origIdx] = Number((gbProb[gbBest] * 100).toFixed(1));

      regOofPreds[origIdx] = rfReg.predict(x);
    });
  }

  const rfMetrics = computeClassificationMetrics(ds.yClassIdx, rfPreds);
  const gbdtMetrics = computeClassificationMetrics(ds.yClassIdx, gbdtPreds);

  const models: ClassifierModelCard[] = [
    {
      modelId: 'random_forest',
      name: 'Random Forest Classifier',
      hyperparameters: '36 bagged CART trees · max_depth=4 · mtry=3 · Gini',
      cvFolds: foldsCount,
      ...rfMetrics,
      outOfFoldPredictions: ds.districtIds.map((id, i) => ({
        districtId: id,
        actualClass: DEV_CLASSES[ds.yClassIdx[i]],
        predictedClass: DEV_CLASSES[rfPreds[i]],
        confidencePct: rfConfs[i],
        correct: ds.yClassIdx[i] === rfPreds[i],
      })),
    },
    {
      modelId: 'gbdt',
      name: 'Gradient Boosted Trees (GBDT)',
      hyperparameters: '24 softmax boosting rounds · max_depth=2 · lr=0.18',
      cvFolds: foldsCount,
      ...gbdtMetrics,
      outOfFoldPredictions: ds.districtIds.map((id, i) => ({
        districtId: id,
        actualClass: DEV_CLASSES[ds.yClassIdx[i]],
        predictedClass: DEV_CLASSES[gbdtPreds[i]],
        confidencePct: gbdtConfs[i],
        correct: ds.yClassIdx[i] === gbdtPreds[i],
      })),
    },
  ];

  // Out-of-fold regression validation metrics
  const meanY = ds.yDei.reduce((a, b) => a + b, 0) / n;
  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < n; i++) {
    ssRes += (ds.yDei[i] - regOofPreds[i]) ** 2;
    ssTot += (ds.yDei[i] - meanY) ** 2;
  }
  const regressorCvRmse = Number(Math.sqrt(ssRes / Math.max(1, n)).toFixed(2));
  const regressorCvR2 = Number((1 - ssRes / Math.max(1e-9, ssTot)).toFixed(3));

  // Train full Random Forest Regressor for Game-Theoretic Shapley Attribution
  const fullScaler = fitStandardScaler(ds.X);
  const XFull = transformWithScaler(ds.X, fullScaler);
  const explainerModel = new RandomForestRegressor();
  explainerModel.fit(XFull, ds.yDei, 44, seed + 503);

  const fullPredictions = XFull.map((x) => explainerModel.predict(x));
  const baseValuePhi0 = fullPredictions.reduce((a, b) => a + b, 0) / n;

  // Game-Theoretic Permutation Shapley (48 permutations over empirical background distribution)
  const shapRng = createSeededRng(seed + 999);
  const permutations = 48;
  const districtShap: Record<string, DistrictShapExplanation> = {};
  const globalAbsSums = new Array<number>(p).fill(0);

  for (let i = 0; i < n; i++) {
    const x = XFull[i];
    const phi = new Array<number>(p).fill(0);
    const fx = fullPredictions[i];

    for (let m = 0; m < permutations; m++) {
      // Sample a background reference observation z from dataset
      const bgIdx = Math.floor(shapRng() * n);
      const bg = XFull[bgIdx];

      const perm = Array.from({ length: p }, (_, j) => j);
      for (let a = p - 1; a > 0; a--) {
        const b = Math.floor(shapRng() * (a + 1));
        [perm[a], perm[b]] = [perm[b], perm[a]];
      }

      const hybrid = [...bg];
      let prevPred = explainerModel.predict(hybrid);

      for (const fIdx of perm) {
        hybrid[fIdx] = x[fIdx];
        const nextPred = explainerModel.predict(hybrid);
        phi[fIdx] += nextPred - prevPred;
        prevPred = nextPred;
      }
    }

    for (let j = 0; j < p; j++) phi[j] /= permutations;

    // Enforce exact Shapley efficiency axiom: phi_0 + sum(phi_j) == f(x)
    const sumPhi = phi.reduce((a, b) => a + b, 0);
    const targetShift = fx - baseValuePhi0;
    const correction = (targetShift - sumPhi) / p;
    for (let j = 0; j < p; j++) {
      phi[j] += correction;
      globalAbsSums[j] += Math.abs(phi[j]);
    }

    const contributions = phi
      .map((val, j) => ({
        featureKey: ds.featureKeys[j],
        feature: ds.featureLabels[j],
        rawValue: Number(ds.X[i][j].toFixed(1)),
        shapValue: Number(val.toFixed(3)),
      }))
      .sort((a, b) => Math.abs(b.shapValue) - Math.abs(a.shapValue));

    const roundedSum = contributions.reduce((s, c) => s + c.shapValue, 0);
    districtShap[ds.districtIds[i]] = {
      districtId: ds.districtIds[i],
      baseValuePhi0: Number(baseValuePhi0.toFixed(2)),
      predictedDei: Number(fx.toFixed(2)),
      actualDei: ds.yDei[i],
      efficiencyResidual: Number(Math.abs(baseValuePhi0 + roundedSum - fx).toFixed(4)),
      contributions,
    };
  }

  const globalShapImportance = globalAbsSums
    .map((sum, j) => ({
      featureKey: ds.featureKeys[j],
      feature: ds.featureLabels[j],
      meanAbsShap: Number((sum / n).toFixed(3)),
    }))
    .sort((a, b) => b.meanAbsShap - a.meanAbsShap);

  return {
    leakFreeFeatures: ds.featureLabels,
    cvFolds: foldsCount,
    models,
    regressorCvRmse,
    regressorCvR2,
    globalShapImportance,
    districtShap,
  };
}
