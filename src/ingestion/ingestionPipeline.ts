import crypto from 'node:crypto';
import ExcelJS from 'exceljs';
import type { DistrictRecord, IndicatorClassification } from '../types/economic';
import { AP_DISTRICTS } from '../data/apDistricts';
import {
  parseAndValidateOfficialDistrictCsv,
  type DatasetImportValidationReport,
} from '../utils/datasetImporter';

export type IngestionFormat = 'csv' | 'json' | 'xlsx';

export const MAX_INGEST_BYTES = 2 * 1024 * 1024; // 2 MB

export interface IngestionMetadataInput {
  sourceName: string;
  sourceUrl: string;
  publishingDepartment: string;
  referenceYear: string;
  dataCollectionDate: string;
  geographyLevel: string;
  units: string;
  originalFileName: string;
  classification: IndicatorClassification;
  limitations?: string;
}

export interface IngestionResult {
  accepted: boolean;
  duplicateChecksum: boolean;
  sha256: string;
  safeStorageFileName: string;
  format: IngestionFormat;
  importedAtUtc: string;
  metadata: IngestionMetadataInput;
  report: DatasetImportValidationReport;
  error?: string;
}

const DISTRICT_ALIAS_MAP: Record<string, string> = {
  visakhapatnam: 'visakhapatnam',
  vizag: 'visakhapatnam',
  vsp: 'visakhapatnam',
  ntr: 'ntr',
  vijayawada: 'ntr',
  'east godavari': 'east-godavari',
  'west godavari': 'west-godavari',
  'ysr kadapa': 'ysr-kadapa',
  kadapa: 'ysr-kadapa',
  ysr: 'ysr-kadapa',
  'alluri sitharama raju': 'alluri-sitharama-raju',
  asr: 'alluri-sitharama-raju',
  'sri sathya sai': 'sri-sathya-sai',
  'dr br ambedkar konaseema': 'konaseema',
  konaseema: 'konaseema',
  'sri potti sriramulu nellore': 'nellore',
  'spsr nellore': 'nellore',
  nellore: 'nellore',
};

export function normalizeDistrictIdentifier(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, ' ');
  if (DISTRICT_ALIAS_MAP[cleaned]) {
    return DISTRICT_ALIAS_MAP[cleaned];
  }
  return cleaned.replace(/\s+/g, '-');
}

export function computeBufferSha256(content: Buffer | string): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

export function validateOriginalFilename(
  originalFileName: string,
  format: IngestionFormat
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
    originalFileName.includes('\\')
  ) {
    return { valid: false, error: 'Path traversal or directory separators are not allowed in filename.' };
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(originalFileName) || originalFileName.length > 160) {
    return { valid: false, error: 'Filename contains unsupported characters or exceeds length limit.' };
  }
  const lower = originalFileName.toLowerCase();
  const expectedExt = `.${format}`;
  if (!lower.endsWith(expectedExt)) {
    return {
      valid: false,
      error: `Filename extension must match declared format (${expectedExt}).`,
    };
  }
  return { valid: true };
}

function containsUnsafeExcelFormulaOrExternalLink(cellValue: unknown): boolean {
  if (cellValue && typeof cellValue === 'object') {
    const obj = cellValue as Record<string, unknown>;
    if ('formula' in obj || 'sharedFormula' in obj) {
      return true;
    }
    if ('hyperlink' in obj && typeof obj.hyperlink === 'string') {
      return /^https?:\/\//i.test(obj.hyperlink) || obj.hyperlink.includes('[');
    }
  }
  if (typeof cellValue === 'string') {
    const trimmed = cellValue.trim();
    if (/^[=+\-@]/.test(trimmed) || /WEBSERVICE|HYPERLINK|\[.+\]/i.test(trimmed)) {
      return true;
    }
  }
  return false;
}

function recordsToCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const headers = [
    'districtId',
    'districtName',
    'gddpCurrentCr',
    'nddpCurrentCr',
    'perCapitaIncomeRs',
    'populationLakhs',
    'mandals',
    'agricultureSharePct',
    'industrySharePct',
    'servicesSharePct',
    'sourceRef',
    'referenceYear',
  ];
  const lines = [headers.join(',')];
  for (const row of rows) {
    const rawDistrict = String(row.districtId ?? row.district ?? row.districtName ?? '');
    const normalizedId = normalizeDistrictIdentifier(rawDistrict);
    const cells = headers.map((h) => {
      const val = h === 'districtId' ? normalizedId : (row[h] ?? '');
      const str = String(val);
      return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    });
    lines.push(cells.join(','));
  }
  return lines.join('\n');
}

export class ModularDataIngestionPipeline {
  private readonly seenChecksums = new Set<string>();
  private readonly history: IngestionResult[] = [];

  public listHistory(): IngestionResult[] {
    return [...this.history];
  }

  public hasChecksum(sha256: string): boolean {
    return this.seenChecksums.has(sha256);
  }

  public async ingest(
    format: IngestionFormat,
    payload: Buffer | string,
    metadata: IngestionMetadataInput,
    baselineDistricts: DistrictRecord[] = AP_DISTRICTS
  ): Promise<IngestionResult> {
    const sha256 = computeBufferSha256(payload);
    const safeStorageFileName = `ingest-${sha256.slice(0, 16)}.${format}`;
    const importedAtUtc = new Date().toISOString();

    const fileCheck = validateOriginalFilename(metadata.originalFileName, format);
    if (!fileCheck.valid) {
      return {
        accepted: false,
        duplicateChecksum: false,
        sha256,
        safeStorageFileName,
        format,
        importedAtUtc,
        metadata,
        report: {
          totalDataRows: 0,
          validRows: [],
          invalidRows: [],
          fileErrors: [fileCheck.error || 'Invalid filename.'],
        },
        error: fileCheck.error,
      };
    }

    const byteLength = typeof payload === 'string' ? Buffer.byteLength(payload, 'utf-8') : payload.byteLength;
    if (byteLength === 0 || byteLength > MAX_INGEST_BYTES) {
      const sizeErr = `Dataset payload must be between 1 byte and ${MAX_INGEST_BYTES} bytes.`;
      return {
        accepted: false,
        duplicateChecksum: false,
        sha256,
        safeStorageFileName,
        format,
        importedAtUtc,
        metadata,
        report: {
          totalDataRows: 0,
          validRows: [],
          invalidRows: [],
          fileErrors: [sizeErr],
        },
        error: sizeErr,
      };
    }

    if (this.seenChecksums.has(sha256)) {
      return {
        accepted: false,
        duplicateChecksum: true,
        sha256,
        safeStorageFileName,
        format,
        importedAtUtc,
        metadata,
        report: {
          totalDataRows: 0,
          validRows: [],
          invalidRows: [],
          fileErrors: ['Duplicate dataset checksum: this exact file has already been ingested.'],
        },
        error: 'DUPLICATE_CHECKSUM',
      };
    }

    let csvText = '';
    try {
      if (format === 'csv') {
        csvText = typeof payload === 'string' ? payload : payload.toString('utf-8');
      } else if (format === 'json') {
        const rawJson = typeof payload === 'string' ? payload : payload.toString('utf-8');
        const parsed = JSON.parse(rawJson) as unknown;
        if (!Array.isArray(parsed)) {
          throw new Error('JSON dataset must be an array of district objects.');
        }
        csvText = recordsToCsv(parsed as Record<string, unknown>[]);
      } else if (format === 'xlsx') {
        const workbook = new ExcelJS.Workbook();
        const buf = typeof payload === 'string' ? Buffer.from(payload, 'base64') : payload;
        await workbook.xlsx.load(buf as unknown as ArrayBuffer);
        const sheet = workbook.worksheets[0];
        if (!sheet) {
          throw new Error('XLSX workbook contains no worksheets.');
        }
        const headers: string[] = [];
        const rows: Record<string, unknown>[] = [];
        sheet.eachRow((row, rowNumber) => {
          const rawValues = (row.values as unknown[]).slice(1);
          for (const rawCell of rawValues) {
            if (containsUnsafeExcelFormulaOrExternalLink(rawCell)) {
              throw new Error(`Unsafe Excel formula or external link detected in row ${rowNumber}.`);
            }
          }
          const values = rawValues.map((v) => (v == null ? '' : String(v).trim()));
          if (rowNumber === 1) {
            headers.push(...values);
          } else if (values.some((v) => v.length > 0)) {
            const obj: Record<string, unknown> = {};
            headers.forEach((h, idx) => {
              obj[h] = values[idx] ?? '';
            });
            rows.push(obj);
          }
        });
        csvText = recordsToCsv(rows);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to parse dataset.';
      return {
        accepted: false,
        duplicateChecksum: false,
        sha256,
        safeStorageFileName,
        format,
        importedAtUtc,
        metadata,
        report: {
          totalDataRows: 0,
          validRows: [],
          invalidRows: [],
          fileErrors: [message],
        },
        error: message,
      };
    }

    const report = parseAndValidateOfficialDistrictCsv(csvText, baselineDistricts);
    const accepted =
      report.fileErrors.length === 0 && report.validRows.length > 0 && report.invalidRows.length === 0;

    if (accepted) {
      this.seenChecksums.add(sha256);
    }

    const result: IngestionResult = {
      accepted,
      duplicateChecksum: false,
      sha256,
      safeStorageFileName,
      format,
      importedAtUtc,
      metadata,
      report,
    };
    this.history.unshift(result);
    if (this.history.length > 50) {
      this.history.length = 50;
    }
    return result;
  }
}

export const defaultIngestionPipeline = new ModularDataIngestionPipeline();
