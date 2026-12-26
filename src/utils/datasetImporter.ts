import type { DistrictRecord } from '../types/economic';

export interface ValidatedOverrideRow {
  rowNumber: number;
  districtId: string;
  districtName: string;
  gddpCurrentCr: number;
  nddpCurrentCr: number;
  perCapitaIncomeRs: number;
  populationLakhs: number;
  mandals: number;
  agricultureSharePct: number;
  industrySharePct: number;
  servicesSharePct: number;
  sourceRef: string;
  referenceYear: string;
  diff: {
    gddpDeltaPct: number;
    pciDeltaPct: number;
    popDeltaPct: number;
    mandalsDelta: number;
  };
}

export interface InvalidImportRow {
  rowNumber: number;
  rawDistrict: string;
  errors: string[];
}

export interface DatasetImportValidationReport {
  totalDataRows: number;
  validRows: ValidatedOverrideRow[];
  invalidRows: InvalidImportRow[];
  fileErrors: string[];
}

const REQUIRED_HEADERS = [
  'districtid',
  'gddpcurrentcr',
  'nddpcurrentcr',
  'percapitaincomers',
  'populationlakhs',
  'mandals',
  'agriculturesharepct',
  'industrysharepct',
  'servicessharepct',
] as const;

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_DATA_ROWS = 100;

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function escapeCsvCell(raw: string | number): string {
  const str = String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildOfficialDistrictCsvTemplate(districts: DistrictRecord[]): string {
  const header = [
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

  const rows = districts.map((d) =>
    [
      d.id,
      d.name,
      d.gddpCurrentCr,
      d.nddpCurrentCr,
      d.perCapitaIncomeRs,
      d.populationLakhs,
      d.mandals,
      d.agricultureSharePct,
      d.industrySharePct,
      d.servicesSharePct,
      'AP DES Official Socio-Economic Survey',
      '2024-25',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header.join(','), ...rows].join('\n');
}

function parseFiniteNum(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function parseAndValidateOfficialDistrictCsv(
  csvText: string,
  currentDistricts: DistrictRecord[]
): DatasetImportValidationReport {
  const fileErrors: string[] = [];
  if (!csvText || !csvText.trim()) {
    return {
      totalDataRows: 0,
      validRows: [],
      invalidRows: [],
      fileErrors: ['Uploaded CSV file is empty.'],
    };
  }

  if (csvText.length > MAX_CSV_BYTES) {
    return {
      totalDataRows: 0,
      validRows: [],
      invalidRows: [],
      fileErrors: ['CSV file exceeds the 2 MB upload limit.'],
    };
  }

  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      totalDataRows: 0,
      validRows: [],
      invalidRows: [],
      fileErrors: ['CSV must include a header row and at least one district data row.'],
    };
  }

  const headerCells = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const colIndex = new Map<string, number>();
  headerCells.forEach((h, idx) => colIndex.set(h, idx));

  const missingHeaders = REQUIRED_HEADERS.filter((req) => !colIndex.has(req));
  if (missingHeaders.length > 0) {
    return {
      totalDataRows: 0,
      validRows: [],
      invalidRows: [],
      fileErrors: [`Missing required CSV columns: ${missingHeaders.join(', ')}.`],
    };
  }

  const dataLines = lines.slice(1);
  if (dataLines.length > MAX_DATA_ROWS) {
    fileErrors.push(`File contains ${dataLines.length} rows; only the first ${MAX_DATA_ROWS} rows were inspected.`);
  }

  const byId = new Map(currentDistricts.map((d) => [d.id.toLowerCase(), d]));
  const byName = new Map(currentDistricts.map((d) => [d.name.toLowerCase(), d]));
  const seenIds = new Set<string>();

  const validRows: ValidatedOverrideRow[] = [];
  const invalidRows: InvalidImportRow[] = [];

  for (let i = 0; i < Math.min(dataLines.length, MAX_DATA_ROWS); i++) {
    const rowNumber = i + 2;
    const cells = parseCsvLine(dataLines[i]);
    const getCell = (key: string) => {
      const idx = colIndex.get(key);
      return idx !== undefined ? cells[idx] : undefined;
    };

    const rawDist = (getCell('districtid') || getCell('districtname') || '').trim();
    const matched = byId.get(rawDist.toLowerCase()) ?? byName.get(rawDist.toLowerCase());
    const errors: string[] = [];

    if (!matched) {
      errors.push(`Unknown Andhra Pradesh district "${rawDist || '(blank)'}".`);
    } else if (seenIds.has(matched.id)) {
      errors.push(`Duplicate row for district "${matched.name}".`);
    }

    const gddpCurrentCr = parseFiniteNum(getCell('gddpcurrentcr'));
    const nddpCurrentCr = parseFiniteNum(getCell('nddpcurrentcr'));
    const perCapitaIncomeRs = parseFiniteNum(getCell('percapitaincomers'));
    const populationLakhs = parseFiniteNum(getCell('populationlakhs'));
    const mandalsRaw = parseFiniteNum(getCell('mandals'));
    const agricultureSharePct = parseFiniteNum(getCell('agriculturesharepct'));
    const industrySharePct = parseFiniteNum(getCell('industrysharepct'));
    const servicesSharePct = parseFiniteNum(getCell('servicessharepct'));

    if (gddpCurrentCr === null || gddpCurrentCr <= 0 || gddpCurrentCr > 2_000_000) {
      errors.push('gddpCurrentCr must be between 1 and 2,000,000 Cr.');
    }
    if (nddpCurrentCr === null || nddpCurrentCr <= 0 || (gddpCurrentCr !== null && nddpCurrentCr > gddpCurrentCr)) {
      errors.push('nddpCurrentCr must be positive and <= gddpCurrentCr.');
    }
    if (perCapitaIncomeRs === null || perCapitaIncomeRs < 10_000 || perCapitaIncomeRs > 5_000_000) {
      errors.push('perCapitaIncomeRs must be between ₹10,000 and ₹5,000,000.');
    }
    if (populationLakhs === null || populationLakhs < 0.5 || populationLakhs > 200) {
      errors.push('populationLakhs must be between 0.5 and 200.');
    }
    if (mandalsRaw === null || !Number.isInteger(mandalsRaw) || mandalsRaw < 5 || mandalsRaw > 120) {
      errors.push('mandals must be an integer between 5 and 120.');
    }
    if (
      agricultureSharePct === null ||
      industrySharePct === null ||
      servicesSharePct === null ||
      agricultureSharePct < 0 ||
      industrySharePct < 0 ||
      servicesSharePct < 0
    ) {
      errors.push('Sectoral GVA shares must be non-negative numbers.');
    } else {
      const shareSum = agricultureSharePct + industrySharePct + servicesSharePct;
      if (shareSum < 99 || shareSum > 101) {
        errors.push(`Sectoral GVA shares sum to ${shareSum.toFixed(1)}% (must be 99.0%–101.0%).`);
      }
    }

    if (errors.length > 0 || !matched) {
      invalidRows.push({
        rowNumber,
        rawDistrict: rawDist || `Row ${rowNumber}`,
        errors,
      });
      continue;
    }

    seenIds.add(matched.id);

    const gddpVal = Number(gddpCurrentCr!.toFixed(1));
    const nddpVal = Number(nddpCurrentCr!.toFixed(1));
    const pciVal = Math.round(perCapitaIncomeRs!);
    const popVal = Number(populationLakhs!.toFixed(2));
    const mandalsVal = mandalsRaw!;
    const agriVal = Number(agricultureSharePct!.toFixed(1));
    const indVal = Number(industrySharePct!.toFixed(1));
    const servVal = Number(servicesSharePct!.toFixed(1));

    const sourceRef = (getCell('sourceref') || 'Official DES Verified Upload').trim().slice(0, 160);
    const referenceYear = (getCell('referenceyear') || '2024-25').trim().slice(0, 30);

    validRows.push({
      rowNumber,
      districtId: matched.id,
      districtName: matched.name,
      gddpCurrentCr: gddpVal,
      nddpCurrentCr: nddpVal,
      perCapitaIncomeRs: pciVal,
      populationLakhs: popVal,
      mandals: mandalsVal,
      agricultureSharePct: agriVal,
      industrySharePct: indVal,
      servicesSharePct: servVal,
      sourceRef,
      referenceYear,
      diff: {
        gddpDeltaPct: Number((((gddpVal - matched.gddpCurrentCr) / Math.max(1, matched.gddpCurrentCr)) * 100).toFixed(1)),
        pciDeltaPct: Number((((pciVal - matched.perCapitaIncomeRs) / Math.max(1, matched.perCapitaIncomeRs)) * 100).toFixed(1)),
        popDeltaPct: Number((((popVal - matched.populationLakhs) / Math.max(0.1, matched.populationLakhs)) * 100).toFixed(1)),
        mandalsDelta: mandalsVal - matched.mandals,
      },
    });
  }

  return {
    totalDataRows: Math.min(dataLines.length, MAX_DATA_ROWS),
    validRows,
    invalidRows,
    fileErrors,
  };
}
