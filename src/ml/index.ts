import type { ComputedDistrictAnalytics } from '../types/economic';
import { runPcaAndKMeans, type PcaKMeansResult } from './pcaKmeans';
import {
  runClassificationAndShap,
  type ClassificationAndShapResult,
} from './classificationShap';
import {
  runDistrictEtsWalkForward,
  runIsolationForest,
  runSpatialGnnBenchmark,
  type DistrictEtsForecastResult,
  type IsolationForestResult,
  type SpatialGnnResult,
} from './anomalyGnnForecast';

export * from './mlCore';
export * from './pcaKmeans';
export * from './classificationShap';
export * from './anomalyGnnForecast';

export interface MlPipelineOptions {
  kClusters?: number;
  cvFolds?: number;
  seed?: number;
}

export interface FullMlPipelineResult {
  generatedAt: string;
  parameters: {
    kClusters: number;
    cvFolds: number;
    seed: number;
  };
  pcaKmeans: PcaKMeansResult;
  classificationShap: ClassificationAndShapResult;
  isolationForest: IsolationForestResult;
  spatialGnn: SpatialGnnResult;
}

export function runFullMlPipeline(
  analytics: ComputedDistrictAnalytics[],
  options: MlPipelineOptions = {}
): FullMlPipelineResult {
  const kClusters = Math.max(3, Math.min(6, Math.round(options.kClusters ?? 4)));
  const cvFolds = Math.max(3, Math.min(5, Math.round(options.cvFolds ?? 4)));
  const seed = Math.max(1, Math.min(99999, Math.round(options.seed ?? 2026)));

  const pcaKmeans = runPcaAndKMeans(analytics, kClusters, seed);
  const classificationShap = runClassificationAndShap(analytics, cvFolds, seed);
  const isolationForest = runIsolationForest(analytics, 64, seed);
  const spatialGnn = runSpatialGnnBenchmark(analytics, cvFolds, seed);

  return {
    generatedAt: new Date().toISOString(),
    parameters: { kClusters, cvFolds, seed },
    pcaKmeans,
    classificationShap,
    isolationForest,
    spatialGnn,
  };
}

export { runDistrictEtsWalkForward };
export type { DistrictEtsForecastResult };
