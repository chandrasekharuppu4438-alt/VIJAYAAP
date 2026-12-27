import type { SpatialDiagnosticsReport, SpatialWeightsMatrix } from './spatialStatsTypes';

export function runSpatialDiagnostics(
  ids: string[],
  values: number[],
  weightsMatrix: SpatialWeightsMatrix
): SpatialDiagnosticsReport {
  const failureReasons: string[] = [];
  const n = values.length;

  const seenIds = new Set<string>();
  let duplicateIdCount = 0;
  for (const id of ids) {
    if (seenIds.has(id)) duplicateIdCount++;
    seenIds.add(id);
  }
  if (duplicateIdCount > 0) {
    failureReasons.push(`Detected ${duplicateIdCount} duplicate observation identifier(s).`);
  }

  let missingValueCount = 0;
  const finiteValues: number[] = [];
  for (const v of values) {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      missingValueCount++;
    } else {
      finiteValues.push(v);
    }
  }
  if (missingValueCount > 0) {
    failureReasons.push(`Detected ${missingValueCount} missing or non-finite observation(s).`);
  }

  if (n < 3) {
    failureReasons.push(`At least 3 spatial observations are required (found ${n}).`);
  }

  let weightMatrixValid = true;
  if (
    weightsMatrix.n !== n ||
    ids.length !== n ||
    weightsMatrix.weights.length !== n
  ) {
    weightMatrixValid = false;
    failureReasons.push('Observation length does not match spatial weights matrix dimensions.');
  } else {
    for (let i = 0; i < n; i++) {
      if (weightsMatrix.ids[i] !== ids[i] || weightsMatrix.weights[i].length !== n) {
        weightMatrixValid = false;
        failureReasons.push('Spatial weights matrix IDs or row lengths do not align with observations.');
        break;
      }
      for (let j = 0; j < n; j++) {
        const w = weightsMatrix.weights[i][j];
        if (!Number.isFinite(w) || w < 0) {
          weightMatrixValid = false;
          failureReasons.push('Spatial weights matrix contains negative or non-finite entries.');
          break;
        }
      }
      if (!weightMatrixValid) break;
    }
  }

  if (weightsMatrix.s0 <= 0) {
    weightMatrixValid = false;
    failureReasons.push('Total spatial weight sum S0 must be strictly positive.');
  }

  let invalidRowSumCount = 0;
  if (weightMatrixValid && weightsMatrix.rowStandardized) {
    const islandSet = new Set(weightsMatrix.islands);
    for (let i = 0; i < n; i++) {
      if (islandSet.has(ids[i])) continue;
      const rowSum = weightsMatrix.weights[i].reduce((s, v) => s + v, 0);
      if (Math.abs(rowSum - 1) > 1e-5) {
        invalidRowSumCount++;
      }
    }
    if (invalidRowSumCount > 0) {
      weightMatrixValid = false;
      failureReasons.push(`${invalidRowSumCount} non-island row(s) do not sum to 1.0 under row standardization.`);
    }
  }

  const m = finiteValues.length;
  const sampleMean = m > 0 ? finiteValues.reduce((s, v) => s + v, 0) / m : 0;
  const sampleVariance =
    m > 0 ? finiteValues.reduce((s, v) => s + (v - sampleMean) ** 2, 0) / m : 0;
  const sampleStd = Math.sqrt(sampleVariance);
  const minValue = m > 0 ? Math.min(...finiteValues) : 0;
  const maxValue = m > 0 ? Math.max(...finiteValues) : 0;

  const isConstantVariable = m >= 2 && sampleVariance <= 1e-12;
  if (isConstantVariable) {
    failureReasons.push('Variable is constant (zero variance); spatial autocorrelation is undefined.');
  }

  return {
    observationCount: n,
    missingValueCount,
    duplicateIdCount,
    isConstantVariable,
    weightMatrixValid,
    invalidRowSumCount,
    islands: weightsMatrix.islands,
    connectedComponentCount: weightsMatrix.connectedComponents.length,
    isGraphConnected: weightsMatrix.isConnected,
    sampleMean,
    sampleVariance,
    sampleStd,
    minValue,
    maxValue,
    eligible: failureReasons.length === 0,
    failureReasons,
  };
}
