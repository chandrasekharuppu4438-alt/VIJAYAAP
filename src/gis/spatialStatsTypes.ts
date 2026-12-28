import type { GisDatasetProvenance } from './gisTypes';

export type SpatialWeightMethod =
  | 'contiguity'
  | 'knn'
  | 'distance-band'
  | 'inverse-distance';

export interface SpatialPointInput {
  id: string;
  lat: number;
  lng: number;
}

export interface SpatialWeightsOptions {
  method: SpatialWeightMethod;
  k?: number;
  distanceThresholdKm?: number;
  inversePower?: number;
  rowStandardize?: boolean;
  includeSelf?: boolean;
  provenance?: GisDatasetProvenance;
}

export interface SpatialWeightsMatrix {
  ids: string[];
  n: number;
  method: SpatialWeightMethod;
  weights: number[][];
  rowStandardized: boolean;
  symmetric: boolean;
  includesSelfWeights: boolean;
  s0: number;
  islands: string[];
  connectedComponents: string[][];
  isConnected: boolean;
  distanceNote: string;
  warnings: string[];
}

export interface SpatialDiagnosticsReport {
  observationCount: number;
  missingValueCount: number;
  duplicateIdCount: number;
  isConstantVariable: boolean;
  weightMatrixValid: boolean;
  invalidRowSumCount: number;
  islands: string[];
  connectedComponentCount: number;
  isGraphConnected: boolean;
  sampleMean: number;
  sampleVariance: number;
  sampleStd: number;
  minValue: number;
  maxValue: number;
  eligible: boolean;
  failureReasons: string[];
}

export interface GlobalMoranResult {
  eligible: boolean;
  moransI: number | null;
  expectedI: number | null;
  varianceNull: number | null;
  zScore: number | null;
  pseudoPValue: number | null;
  permutations: number;
  seed: number;
  n: number;
  s0: number;
  method: SpatialWeightMethod;
  sampleMean: number;
  sampleVariance: number;
  interpretation: string;
  limitations: string[];
  diagnostics: SpatialDiagnosticsReport;
}

export type LisaClusterType = 'HH' | 'LL' | 'HL' | 'LH' | 'NS';

export interface LocalMoranUnitResult {
  id: string;
  value: number;
  zValue: number;
  spatialLag: number;
  localI: number;
  pseudoPValue: number;
  bhAdjustedPValue: number;
  significant: boolean;
  clusterType: LisaClusterType;
}

export interface LocalMoranResult {
  eligible: boolean;
  alpha: number;
  permutations: number;
  seed: number;
  multipleTestingMethod: 'benjamini-hochberg' | 'none';
  units: LocalMoranUnitResult[];
  clusterCounts: Record<LisaClusterType, number>;
  limitations: string[];
  diagnostics: SpatialDiagnosticsReport;
}

export type HotspotType = 'Hotspot' | 'Coldspot' | 'NS';

export interface GetisOrdGiStarUnitResult {
  id: string;
  value: number;
  localSum: number;
  giStarZScore: number;
  pseudoPValue: number;
  bhAdjustedPValue: number;
  significant: boolean;
  hotspotType: HotspotType;
  selfWeight: number;
}

export interface GetisOrdGiStarResult {
  eligible: boolean;
  alpha: number;
  permutations: number;
  seed: number;
  multipleTestingMethod: 'benjamini-hochberg' | 'none';
  units: GetisOrdGiStarUnitResult[];
  hotspotCount: number;
  coldspotCount: number;
  nonSignificantCount: number;
  assumptions: string;
  limitations: string[];
  diagnostics: SpatialDiagnosticsReport;
}

export type DistrictEconomicMetricKey =
  | 'dei'
  | 'gddp'
  | 'nddp'
  | 'pci'
  | 'agriculture'
  | 'livestock'
  | 'accessibility'
  | 'investment'
  | 'risk';
