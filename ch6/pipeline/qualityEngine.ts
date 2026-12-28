import fs from 'fs';
import path from 'path';
import { sha256File, sha256String } from './geoValidator';
import type { DataLayer, DatasetQualityScorecard, EvidenceTier, SnapshotManifest } from './types';

export interface DatasetArtifactSpec {
  datasetId: string;
  datasetName: string;
  layer: DataLayer;
  relativePath: string;
  evidenceTier: EvidenceTier;
  rows: Record<string, unknown>[];
  uniqueKeyFn: (row: Record<string, unknown>) => string;
  schemaValid: boolean;
  schemaErrors?: string[];
  anomaliesDetected?: string[];
  provenanceScore?: number;
  consistencyScore?: number;
}

/**
 * Computes duplicate count, null completeness ratio, and weighted 5-pillar
 * Data Quality Scorecard (Completeness, Validity, Uniqueness, Consistency, Provenance).
 */
export function evaluateDatasetQuality(
  spec: DatasetArtifactSpec,
  workspaceRoot: string
): DatasetQualityScorecard {
  const absPath = path.join(workspaceRoot, spec.relativePath);
  const sha256 = fs.existsSync(absPath) ? sha256File(absPath) : sha256String(JSON.stringify(spec.rows));

  const rowCount = spec.rows.length;
  const seen = new Set<string>();
  let duplicateRowCount = 0;
  let nullFieldCount = 0;
  let totalFieldCount = 0;

  for (const row of spec.rows) {
    const key = spec.uniqueKeyFn(row);
    if (seen.has(key)) duplicateRowCount++;
    else seen.add(key);

    for (const val of Object.values(row)) {
      totalFieldCount++;
      if (val === null || val === undefined || val === '') {
        nullFieldCount++;
      }
    }
  }

  const completenessPct =
    totalFieldCount > 0
      ? Number((((totalFieldCount - nullFieldCount) / totalFieldCount) * 100).toFixed(2))
      : 100;

  const completenessScore = Math.round(completenessPct);
  const validityScore = spec.schemaValid ? 100 : Math.max(40, 100 - (spec.schemaErrors?.length ?? 1) * 15);
  const uniquenessScore =
    rowCount > 0 ? Math.round(((rowCount - duplicateRowCount) / rowCount) * 100) : 100;
  const consistencyScore =
    spec.consistencyScore ?? Math.max(70, 100 - (spec.anomaliesDetected?.length ?? 0) * 6);
  const provenanceScore = spec.provenanceScore ?? 95;

  const compositeQualityScore = Number(
    (
      0.25 * completenessScore +
      0.25 * validityScore +
      0.15 * uniquenessScore +
      0.2 * consistencyScore +
      0.15 * provenanceScore
    ).toFixed(1)
  );

  const grade: DatasetQualityScorecard['grade'] =
    compositeQualityScore >= 90
      ? 'A'
      : compositeQualityScore >= 80
        ? 'B'
        : compositeQualityScore >= 70
          ? 'C'
          : 'D';

  return {
    datasetId: spec.datasetId,
    datasetName: spec.datasetName,
    layer: spec.layer,
    filePath: spec.relativePath,
    sha256,
    rowCount,
    duplicateRowCount,
    nullFieldCount,
    totalFieldCount,
    completenessPct,
    schemaValid: spec.schemaValid,
    schemaErrors: spec.schemaErrors ?? [],
    anomaliesDetected: spec.anomaliesDetected ?? [],
    completenessScore,
    validityScore,
    uniquenessScore,
    consistencyScore,
    provenanceScore,
    compositeQualityScore,
    grade,
  };
}

export function writeJsonArtifact(workspaceRoot: string, relativePath: string, payload: unknown): {
  bytes: number;
  sha256: string;
} {
  const absPath = path.join(workspaceRoot, relativePath);
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  const content = JSON.stringify(payload, null, 2);
  fs.writeFileSync(absPath, content, 'utf8');
  return {
    bytes: Buffer.byteLength(content, 'utf8'),
    sha256: sha256String(content),
  };
}

export function writeVersionedSnapshotManifest(
  workspaceRoot: string,
  version: string,
  entries: SnapshotManifest['datasets'],
  scorecards: DatasetQualityScorecard[],
  externalDataGapsCount: number
): SnapshotManifest {
  const overallQualityScore =
    scorecards.length > 0
      ? Number(
          (
            scorecards.reduce((s, c) => s + c.compositeQualityScore, 0) / scorecards.length
          ).toFixed(1)
        )
      : 0;

  const totalOfficialRecordsIngested = entries
    .filter((e) => e.layer === 'cleaned')
    .reduce((s, e) => s + e.recordCount, 0);

  const manifest: SnapshotManifest = {
    snapshotVersion: version,
    generatedAt: new Date().toISOString(),
    platformVersion: 'VIJAYAAP-Ch6-Enhancement-1.0',
    frozenReleasePreserved: true,
    datasets: entries,
    overallQualityScore,
    totalOfficialRecordsIngested,
    externalDataGapsCount,
  };

  writeJsonArtifact(workspaceRoot, `ch6/data/snapshots/${version}-snapshot-manifest.json`, manifest);
  return manifest;
}
