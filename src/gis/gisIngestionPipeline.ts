import crypto from 'node:crypto';
import zlib from 'node:zlib';
import type { Feature, FeatureCollection, Point } from 'geojson';
import type { IndicatorClassification } from '../types/economic';
import {
  AdministrativeHierarchyIndex,
  defaultAdministrativeHierarchy,
} from './administrativeHierarchy';
import type { AdministrativeLevel } from './administrativeTypes';
import { assertSupportedCrs } from './coordinateUtils';
import { validateGeoJson } from './geoJsonValidator';
import type { BoundingBox2D, GeoJsonValidationResult, SupportedCrs } from './gisTypes';
import { computeCollectionBbox, isBboxWithinAndhraPradesh } from './spatialOperations';

export type GisIngestionFormat = 'geojson' | 'csv' | 'zip' | 'shapefile' | 'geopackage';
export type GisSourceAuthorityType = 'official_government' | 'osm_supplementary' | 'analytical_estimated';

export const MAX_GIS_INGEST_BYTES = 2 * 1024 * 1024; // 2 MB raw/compressed payload
export const MAX_ZIP_ENTRIES = 20;
export const MAX_ZIP_UNCOMPRESSED_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_ZIP_COMPRESSION_RATIO = 25;

const ALLOWED_ZIP_EXTENSIONS = new Set([
  '.geojson',
  '.json',
  '.csv',
  '.shp',
  '.dbf',
  '.shx',
  '.prj',
  '.cpg',
  '.gpkg',
]);

export interface GisIngestionLifecycle {
  metadataRegistered: boolean;
  fileAcquired: boolean;
  geometryParsed: boolean;
  geometryValidated: boolean;
  administrativeRelationshipVerified: boolean;
  officialProvenanceVerified: boolean;
}

export interface GisIngestionMetadata {
  layerId: string;
  datasetName: string;
  sourceName: string;
  sourceUrl?: string;
  sourceType: GisSourceAuthorityType;
  administrativeLevel: AdministrativeLevel | 'hub';
  crs: SupportedCrs;
  originalFileName: string;
  license: string;
  acquisitionDate?: string;
  limitations?: string;
  /** Must be explicitly true by an Admin after verifying official government provenance */
  adminOfficialAttestation?: boolean;
  /** Required to replace an already-ingested layer version */
  replaceVersion?: boolean;
}

export interface GisIngestionReport {
  accepted: boolean;
  duplicateChecksum: boolean;
  versionConflict: boolean;
  layerId: string;
  dataVersion: number;
  sha256: string;
  safeStorageFileName: string;
  format: GisIngestionFormat;
  acquiredAtUtc: string;
  featureCount: number;
  bbox: BoundingBox2D | null;
  withinAndhraPradeshBounds: boolean;
  missingAttributes: string[];
  duplicateFeatureIds: string[];
  adminMatchCount: number;
  adminUnmatchedIdentifiers: string[];
  resultingClassification: IndicatorClassification;
  lifecycle: GisIngestionLifecycle;
  validation: GeoJsonValidationResult | null;
  errors: string[];
  warnings: string[];
}

export interface IngestedGisDatasetVersion {
  layerId: string;
  dataVersion: number;
  sha256: string;
  acquiredAtUtc: string;
  metadata: GisIngestionMetadata;
  report: GisIngestionReport;
  featureCollection: FeatureCollection;
}

export function computeGisSha256(content: Buffer | string): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

export function validateGisFilename(
  originalFileName: string,
  format: GisIngestionFormat
): { valid: boolean; error?: string } {
  if (!originalFileName || typeof originalFileName !== 'string') {
    return { valid: false, error: 'Missing originalFileName.' };
  }
  if (originalFileName.includes('\0') || /[\x00-\x1f]/.test(originalFileName)) {
    return { valid: false, error: 'Filename contains invalid control characters or null bytes.' };
  }
  if (
    originalFileName.includes('..') ||
    originalFileName.includes('/') ||
    originalFileName.includes('\\') ||
    /^[a-zA-Z]:/.test(originalFileName)
  ) {
    return { valid: false, error: 'Path traversal or directory separators are not allowed.' };
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(originalFileName) || originalFileName.length > 160) {
    return { valid: false, error: 'Filename contains unsupported characters or exceeds length limit.' };
  }
  const lower = originalFileName.toLowerCase();
  const validExt =
    (format === 'geojson' && (lower.endsWith('.geojson') || lower.endsWith('.json'))) ||
    (format === 'csv' && lower.endsWith('.csv')) ||
    (format === 'zip' && lower.endsWith('.zip')) ||
    (format === 'shapefile' && lower.endsWith('.shp')) ||
    (format === 'geopackage' && lower.endsWith('.gpkg'));

  if (!validExt) {
    return { valid: false, error: `Filename extension does not match declared format "${format}".` };
  }
  return { valid: true };
}

export interface ZipEntryResult {
  name: string;
  content: Buffer;
}

/**
 * Minimal, dependency-free ZIP local-header extractor with strict path-traversal
 * and zip-bomb protections. Supports Store (0) and Deflate (8).
 */
export function extractSafeZipEntries(zipBuffer: Buffer): {
  valid: boolean;
  entries: ZipEntryResult[];
  error?: string;
} {
  if (zipBuffer.length > MAX_GIS_INGEST_BYTES) {
    return { valid: false, entries: [], error: 'ZIP archive exceeds maximum allowed size (2 MB).' };
  }
  if (zipBuffer.length < 30 || zipBuffer.readUInt32LE(0) !== 0x04034b50) {
    return { valid: false, entries: [], error: 'Invalid ZIP archive header.' };
  }

  const entries: ZipEntryResult[] = [];
  let offset = 0;
  let totalUncompressed = 0;

  while (offset + 30 <= zipBuffer.length) {
    const sig = zipBuffer.readUInt32LE(offset);
    if (sig !== 0x04034b50) {
      break; // Reached central directory or end of local headers
    }

    if (entries.length >= MAX_ZIP_ENTRIES) {
      return { valid: false, entries: [], error: `ZIP archive exceeds max ${MAX_ZIP_ENTRIES} entries.` };
    }

    const flags = zipBuffer.readUInt16LE(offset + 6);
    const compressionMethod = zipBuffer.readUInt16LE(offset + 8);
    const compressedSize = zipBuffer.readUInt32LE(offset + 18);
    const uncompressedSize = zipBuffer.readUInt32LE(offset + 22);
    const fileNameLen = zipBuffer.readUInt16LE(offset + 26);
    const extraLen = zipBuffer.readUInt16LE(offset + 28);

    if ((flags & 0x08) !== 0) {
      return {
        valid: false,
        entries: [],
        error: 'ZIP entries with data-descriptor streaming flags are not supported.',
      };
    }

    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLen;
    const dataStart = nameEnd + extraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > zipBuffer.length) {
      return { valid: false, entries: [], error: 'Truncated or malformed ZIP entry.' };
    }

    const entryName = zipBuffer.slice(nameStart, nameEnd).toString('utf8');
    if (
      entryName.includes('\0') ||
      entryName.includes('..') ||
      entryName.startsWith('/') ||
      entryName.startsWith('\\') ||
      /^[a-zA-Z]:/.test(entryName)
    ) {
      return {
        valid: false,
        entries: [],
        error: `Unsafe ZIP entry path rejected: "${entryName}".`,
      };
    }

    // Skip directory entries
    if (!entryName.endsWith('/')) {
      const dotIdx = entryName.lastIndexOf('.');
      const ext = dotIdx >= 0 ? entryName.slice(dotIdx).toLowerCase() : '';
      if (!ALLOWED_ZIP_EXTENSIONS.has(ext)) {
        return {
          valid: false,
          entries: [],
          error: `Unsupported file type inside ZIP archive: "${entryName}".`,
        };
      }

      if (
        compressedSize > 0 &&
        uncompressedSize / compressedSize > MAX_ZIP_COMPRESSION_RATIO
      ) {
        return {
          valid: false,
          entries: [],
          error: `ZIP compression ratio exceeds ${MAX_ZIP_COMPRESSION_RATIO}:1 safety limit.`,
        };
      }

      totalUncompressed += uncompressedSize;
      if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
        return {
          valid: false,
          entries: [],
          error: 'ZIP uncompressed size exceeds 10 MB safety limit.',
        };
      }

      const compressedSlice = zipBuffer.slice(dataStart, dataEnd);
      let content: Buffer;
      if (compressionMethod === 0) {
        content = compressedSlice;
      } else if (compressionMethod === 8) {
        content = zlib.inflateRawSync(compressedSlice, {
          maxOutputLength: MAX_ZIP_UNCOMPRESSED_BYTES,
        });
      } else {
        return {
          valid: false,
          entries: [],
          error: `Unsupported ZIP compression method (${compressionMethod}) for "${entryName}".`,
        };
      }

      entries.push({ name: entryName, content });
    }

    offset = dataEnd;
  }

  if (entries.length === 0) {
    return { valid: false, entries: [], error: 'ZIP archive contains no readable GIS files.' };
  }
  return { valid: true, entries };
}

function parseCsvCoordinatesToFeatureCollection(csvText: string): {
  fc: FeatureCollection | null;
  errors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { fc: null, errors: ['CSV must include a header row and at least one data row.'] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const lowerHeaders = headers.map((h) => h.toLowerCase());
  const latIdx = lowerHeaders.findIndex((h) => h === 'lat' || h === 'latitude');
  const lngIdx = lowerHeaders.findIndex((h) => h === 'lng' || h === 'lon' || h === 'longitude');
  if (latIdx === -1 || lngIdx === -1) {
    return {
      fc: null,
      errors: ['CSV coordinate dataset must include latitude (lat/latitude) and longitude (lng/lon/longitude) columns.'],
    };
  }

  const features: Feature<Point>[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const lat = Number(cols[latIdx]);
    const lng = Number(cols[lngIdx]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      errors.push(`Row ${i + 1}: non-finite coordinates.`);
      continue;
    }
    const props: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      if (idx !== latIdx && idx !== lngIdx) {
        props[h] = cols[idx] ?? '';
      }
    });
    const featureId = String(props.id ?? props.code ?? props.name ?? `row-${i}`);
    features.push({
      type: 'Feature',
      id: featureId,
      properties: props,
      geometry: {
        type: 'Point',
        coordinates: [lng, lat],
      },
    });
  }

  if (errors.length > 0 || features.length === 0) {
    return { fc: null, errors: errors.length > 0 ? errors : ['No valid coordinate rows found.'] };
  }

  return {
    fc: {
      type: 'FeatureCollection',
      features,
    },
    errors: [],
  };
}

function normalizeNameKey(v: unknown): string {
  return String(v ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export class GisIngestionPipeline {
  private readonly seenChecksums = new Set<string>();
  private readonly latestByLayerId = new Map<string, IngestedGisDatasetVersion>();
  private readonly versionHistory = new Map<string, IngestedGisDatasetVersion[]>();
  private readonly hierarchy: AdministrativeHierarchyIndex;

  constructor(hierarchy: AdministrativeHierarchyIndex = defaultAdministrativeHierarchy) {
    this.hierarchy = hierarchy;
  }

  public getLatestDataset(layerId: string): IngestedGisDatasetVersion | undefined {
    return this.latestByLayerId.get(layerId);
  }

  public getVersionHistory(layerId: string): IngestedGisDatasetVersion[] {
    return [...(this.versionHistory.get(layerId) ?? [])];
  }

  public listIngestedLayers(): IngestedGisDatasetVersion[] {
    return Array.from(this.latestByLayerId.values());
  }

  public ingest(
    format: GisIngestionFormat,
    payload: string | Buffer,
    metadata: GisIngestionMetadata
  ): GisIngestionReport {
    const acquiredAtUtc = new Date().toISOString();
    const rawBuffer = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, 'utf8');
    const sha256 = computeGisSha256(rawBuffer);
    const safeStorageFileName = `${metadata.layerId}-${sha256.slice(0, 12)}.${format}`;
    const existingLatest = this.latestByLayerId.get(metadata.layerId);
    const nextVersion = existingLatest ? existingLatest.dataVersion + 1 : 1;

    const lifecycle: GisIngestionLifecycle = {
      metadataRegistered: true,
      fileAcquired: rawBuffer.length > 0,
      geometryParsed: false,
      geometryValidated: false,
      administrativeRelationshipVerified: false,
      officialProvenanceVerified: false,
    };

    const makeErrorReport = (
      errors: string[],
      warnings: string[] = [],
      overrides: Partial<GisIngestionReport> = {}
    ): GisIngestionReport => ({
      accepted: false,
      duplicateChecksum: false,
      versionConflict: false,
      layerId: metadata.layerId,
      dataVersion: existingLatest?.dataVersion ?? 0,
      sha256,
      safeStorageFileName,
      format,
      acquiredAtUtc,
      featureCount: 0,
      bbox: null,
      withinAndhraPradeshBounds: false,
      missingAttributes: [],
      duplicateFeatureIds: [],
      adminMatchCount: 0,
      adminUnmatchedIdentifiers: [],
      resultingClassification: 'MISSING',
      lifecycle,
      validation: null,
      errors,
      warnings,
      ...overrides,
    });

    if (rawBuffer.length === 0) {
      return makeErrorReport(['Uploaded GIS payload is empty.']);
    }
    if (rawBuffer.length > MAX_GIS_INGEST_BYTES) {
      return makeErrorReport([`Payload exceeds max size (${MAX_GIS_INGEST_BYTES} bytes).`]);
    }

    const fileCheck = validateGisFilename(metadata.originalFileName, format);
    if (!fileCheck.valid) {
      return makeErrorReport([fileCheck.error ?? 'Invalid originalFileName.']);
    }

    try {
      assertSupportedCrs(metadata.crs);
    } catch (err) {
      return makeErrorReport([err instanceof Error ? err.message : 'Unsupported CRS.']);
    }

    if (this.seenChecksums.has(sha256)) {
      return makeErrorReport(
        ['Duplicate dataset checksum: this exact GIS file has already been ingested.'],
        [],
        { duplicateChecksum: true }
      );
    }

    if (existingLatest && !metadata.replaceVersion) {
      return makeErrorReport(
        [
          `Layer "${metadata.layerId}" already has validated version v${existingLatest.dataVersion}. Pass replaceVersion=true to record a new version.`,
        ],
        [],
        { versionConflict: true }
      );
    }

    const warnings: string[] = [];
    let parsedFc: FeatureCollection | null = null;

    if (format === 'shapefile' || format === 'geopackage') {
      return makeErrorReport([
        `Binary ${format} files cannot be parsed directly in the TypeScript runtime without external GDAL/ogr2ogr conversion. Convert to RFC 7946 GeoJSON (EPSG:4326) and ingest as geojson or zip.`,
      ]);
    }

    if (format === 'zip') {
      const zipResult = extractSafeZipEntries(rawBuffer);
      if (!zipResult.valid) {
        return makeErrorReport([zipResult.error ?? 'ZIP archive validation failed.']);
      }
      const geoEntry = zipResult.entries.find(
        (e) => e.name.toLowerCase().endsWith('.geojson') || e.name.toLowerCase().endsWith('.json')
      );
      const csvEntry = zipResult.entries.find((e) => e.name.toLowerCase().endsWith('.csv'));
      if (geoEntry) {
        try {
          parsedFc = JSON.parse(geoEntry.content.toString('utf8')) as FeatureCollection;
        } catch {
          return makeErrorReport([`Invalid JSON inside ZIP entry "${geoEntry.name}".`]);
        }
      } else if (csvEntry) {
        const csvParsed = parseCsvCoordinatesToFeatureCollection(csvEntry.content.toString('utf8'));
        if (!csvParsed.fc) {
          return makeErrorReport(csvParsed.errors);
        }
        parsedFc = csvParsed.fc;
      } else {
        return makeErrorReport([
          'ZIP archive contains no .geojson/.json/.csv dataset. Binary .shp/.gpkg entries must be converted to GeoJSON first.',
        ]);
      }
    } else if (format === 'csv') {
      const csvParsed = parseCsvCoordinatesToFeatureCollection(rawBuffer.toString('utf8'));
      if (!csvParsed.fc) {
        return makeErrorReport(csvParsed.errors);
      }
      parsedFc = csvParsed.fc;
    } else {
      try {
        parsedFc = JSON.parse(rawBuffer.toString('utf8')) as FeatureCollection;
      } catch {
        return makeErrorReport(['Invalid GeoJSON syntax: failed to parse JSON.']);
      }
    }

    if (!parsedFc || parsedFc.type !== 'FeatureCollection' || !Array.isArray(parsedFc.features)) {
      return makeErrorReport(['GIS payload must be a valid GeoJSON FeatureCollection.']);
    }

    lifecycle.geometryParsed = true;

    const validation = validateGeoJson(parsedFc, metadata.crs);
    if (!validation.valid) {
      return makeErrorReport(
        validation.errors.map((e) => `${e.code}: ${e.message}`),
        validation.warnings.map((w) => `${w.code}: ${w.message}`),
        { validation, featureCount: validation.featureCount }
      );
    }

    lifecycle.geometryValidated = true;
    for (const w of validation.warnings) {
      warnings.push(`${w.code}: ${w.message}`);
    }

    const bbox = computeCollectionBbox(parsedFc);
    const withinAp = bbox ? isBboxWithinAndhraPradesh(bbox) : false;
    if (!withinAp) {
      warnings.push('Collection bounding box extends outside standard Andhra Pradesh extent.');
    }

    // Check duplicate feature IDs and missing required attributes
    const seenFeatureIds = new Set<string>();
    const duplicateFeatureIds: string[] = [];
    const missingAttrSet = new Set<string>();

    for (let i = 0; i < parsedFc.features.length; i++) {
      const feat = parsedFc.features[i];
      const props = (feat.properties ?? {}) as Record<string, unknown>;
      const fid = feat.id !== undefined && feat.id !== null ? String(feat.id) : String(props.id ?? '');
      if (!fid) {
        missingAttrSet.add('id');
      } else if (seenFeatureIds.has(fid)) {
        duplicateFeatureIds.push(fid);
      } else {
        seenFeatureIds.add(fid);
      }
      if (!props.name && !props.districtName && !props.mandalName) {
        missingAttrSet.add('name');
      }
      if (metadata.administrativeLevel === 'mandal' && !props.districtId && !props.parentId) {
        missingAttrSet.add('districtId');
      }
    }

    if (duplicateFeatureIds.length > 0) {
      return makeErrorReport(
        [`Duplicate feature identifiers detected: ${duplicateFeatureIds.join(', ')}`],
        warnings,
        {
          validation,
          bbox,
          withinAndhraPradeshBounds: withinAp,
          featureCount: parsedFc.features.length,
          duplicateFeatureIds,
          missingAttributes: Array.from(missingAttrSet),
        }
      );
    }

    // Administrative relationship check against hierarchy
    const knownDistricts = this.hierarchy.filterByLevel('district');
    const districtLookup = new Set<string>();
    for (const d of knownDistricts) {
      districtLookup.add(normalizeNameKey(d.id));
      districtLookup.add(normalizeNameKey(d.code));
      districtLookup.add(normalizeNameKey(d.name));
    }

    let adminMatchCount = 0;
    const adminUnmatchedIdentifiers: string[] = [];

    if (metadata.administrativeLevel === 'district' || metadata.administrativeLevel === 'mandal') {
      for (const feat of parsedFc.features) {
        const props = (feat.properties ?? {}) as Record<string, unknown>;
        const keySource =
          metadata.administrativeLevel === 'district'
            ? (feat.id ?? props.id ?? props.districtId ?? props.code ?? props.name)
            : (props.districtId ?? props.parentId);
        const key = normalizeNameKey(keySource);
        if (key && districtLookup.has(key)) {
          adminMatchCount += 1;
        } else {
          adminUnmatchedIdentifiers.push(String(keySource ?? 'unknown'));
        }
      }
      lifecycle.administrativeRelationshipVerified =
        parsedFc.features.length > 0 && adminUnmatchedIdentifiers.length === 0;
    } else {
      lifecycle.administrativeRelationshipVerified = true;
      adminMatchCount = parsedFc.features.length;
    }

    // Strict provenance transition rules (never trust filename/sourceName alone)
    let resultingClassification: IndicatorClassification;
    if (metadata.sourceType === 'osm_supplementary') {
      resultingClassification = 'DERIVED_FROM_OFFICIAL';
      lifecycle.officialProvenanceVerified = false;
      warnings.push('OSM/supplementary dataset cannot be classified as OFFICIAL_VERIFIED.');
    } else if (metadata.sourceType === 'analytical_estimated') {
      resultingClassification = 'ESTIMATED';
      lifecycle.officialProvenanceVerified = false;
    } else if (
      metadata.adminOfficialAttestation === true &&
      lifecycle.geometryValidated &&
      lifecycle.administrativeRelationshipVerified
    ) {
      resultingClassification = 'OFFICIAL_VERIFIED';
      lifecycle.officialProvenanceVerified = true;
    } else {
      resultingClassification = 'OFFICIAL_PENDING_VALIDATION';
      lifecycle.officialProvenanceVerified = false;
      if (metadata.adminOfficialAttestation !== true) {
        warnings.push('Official attestation not confirmed; classified as OFFICIAL_PENDING_VALIDATION.');
      }
      if (!lifecycle.administrativeRelationshipVerified) {
        warnings.push(
          `Administrative relationships incomplete (${adminUnmatchedIdentifiers.length} unmatched); classified as OFFICIAL_PENDING_VALIDATION.`
        );
      }
    }

    const report: GisIngestionReport = {
      accepted: true,
      duplicateChecksum: false,
      versionConflict: false,
      layerId: metadata.layerId,
      dataVersion: nextVersion,
      sha256,
      safeStorageFileName,
      format,
      acquiredAtUtc,
      featureCount: parsedFc.features.length,
      bbox,
      withinAndhraPradeshBounds: withinAp,
      missingAttributes: Array.from(missingAttrSet),
      duplicateFeatureIds,
      adminMatchCount,
      adminUnmatchedIdentifiers,
      resultingClassification,
      lifecycle,
      validation,
      errors: [],
      warnings,
    };

    const versionRecord: IngestedGisDatasetVersion = {
      layerId: metadata.layerId,
      dataVersion: nextVersion,
      sha256,
      acquiredAtUtc,
      metadata: { ...metadata },
      report,
      featureCollection: parsedFc,
    };

    this.seenChecksums.add(sha256);
    this.latestByLayerId.set(metadata.layerId, versionRecord);
    const history = this.versionHistory.get(metadata.layerId) ?? [];
    history.push(versionRecord);
    this.versionHistory.set(metadata.layerId, history);

    return report;
  }
}

export const defaultGisIngestionPipeline = new GisIngestionPipeline();
