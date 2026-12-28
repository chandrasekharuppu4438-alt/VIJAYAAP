import crypto from 'node:crypto';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { AP_DISTRICTS } from '../data/apDistricts';
import {
  AP_POLICIES,
  DATA_SOURCE_REGISTRY,
  DISTRICT_CROSSWALK,
  HISTORICAL_LIVESTOCK_13,
  POWER_BI_DAX_MEASURES,
} from '../data/apSupplemental';
import {
  computeAllDistrictAnalytics,
  DEFAULT_DEI_WEIGHTS,
  formatInr,
  formatInrCrore,
} from '../utils/analytics';
import { runDistrictEtsWalkForward } from '../ml/index';
import {
  optimizeStateCapitalAllocation,
  type AllocationStrategy,
} from '../utils/budgetOptimizer';
import {
  runMacroShockStressTest,
  type ShockPresetId,
} from '../utils/stressTestEngine';
import type { RegionName } from '../types/economic';

export const POWER_BI_TABLES = [
  'dim_district',
  'fact_district_economy',
  'fact_livestock_13',
  'bridge_crosswalk',
  'dim_policy',
] as const;

export type PowerBiTableName = (typeof POWER_BI_TABLES)[number];

export interface PowerBiSemanticModelBundle {
  product: 'VIJAYAAP — Andhra Pradesh Economic Intelligence Platform';
  schemaVersion: string;
  generatedAtUtc: string;
  dataArchitecture: 'Firebase Firestore + Zero-SQL Semantic Feed';
  datasetSha256: string;
  tables: {
    dim_district: Array<Record<string, string | number>>;
    fact_district_economy: Array<Record<string, string | number>>;
    fact_livestock_13: Array<Record<string, string | number>>;
    bridge_crosswalk: Array<Record<string, string | number>>;
    dim_policy: Array<Record<string, string | number>>;
  };
  daxMeasures: typeof POWER_BI_DAX_MEASURES;
  relationships: Array<{
    fromTable: string;
    fromColumn: string;
    toTable: string;
    toColumn: string;
    cardinality: string;
  }>;
}

export function buildPowerBiSemanticModel(): PowerBiSemanticModelBundle {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  const dim_district = analytics.map((a) => ({
    DistrictKey: a.district.id,
    DistrictCode: a.district.code,
    DistrictName: a.district.name,
    MacroRegion: a.district.region,
    Headquarters: a.district.headquarters,
    MandalsCount: a.district.mandals,
    AreaSqKm: a.district.areaSqKm,
    Predecessor13District: a.district.predecessor13,
    StrategicCorridor: a.district.corridorTag,
    ClusterArchetype: a.clusterLabel,
    DevelopmentClass: a.devClass,
  }));

  const fact_district_economy = analytics.map((a) => ({
    DistrictKey: a.district.id,
    ReferenceYear: '2024-25',
    GDDP_Current_Cr: a.district.gddpCurrentCr,
    GDDP_Constant_Cr: a.district.gddpConstantCr,
    NDDP_Current_Cr: a.district.nddpCurrentCr,
    PerCapitaIncome_Rs: a.district.perCapitaIncomeRs,
    Population_Lakhs: a.district.populationLakhs,
    RealGrowth_Pct: a.district.realGrowthPct,
    CAGR_5Yr_Pct: a.district.cagr5YrPct,
    AgricultureShare_Pct: a.district.agricultureSharePct,
    IndustryShare_Pct: a.district.industrySharePct,
    ServicesShare_Pct: a.district.servicesSharePct,
    DEI_Score: a.deiScore,
    DEI_StateRank: a.rank,
    Dim_Economic: a.dimScores.economic,
    Dim_Agriculture: a.dimScores.agriculture,
    Dim_Industrial: a.dimScores.industrial,
    Dim_HumanDev: a.dimScores.humanDev,
    Dim_Infrastructure: a.dimScores.infrastructure,
    Dim_MarketAccess: a.dimScores.marketAccess,
    DiversificationScore: a.diversificationScore,
    HHI: a.hhi,
    CompositeRiskScore: a.compositeRiskScore,
    RiskLevel: a.riskLevel,
    Literacy_Pct: a.district.literacyPct,
    Urbanisation_Pct: a.district.urbanisationPct,
    PortRailAccessScore: a.district.portRailAccessScore,
  }));

  const fact_livestock_13 = HISTORICAL_LIVESTOCK_13.map((l) => {
    const cattleDeltaPct = Number(
      (((l.cattle2019 - l.cattle2007) / Math.max(1, l.cattle2007)) * 100).toFixed(2)
    );
    const buffaloDeltaPct = Number(
      (((l.buffalo2019 - l.buffalo2007) / Math.max(1, l.buffalo2007)) * 100).toFixed(2)
    );
    return {
      OldDistrictKey: l.oldDistrictId,
      OldDistrictName: l.oldDistrictName,
      MacroRegion: l.region,
      AreaSqKm: l.areaSqKm,
      Cattle_2007: l.cattle2007,
      Cattle_2019: l.cattle2019,
      Cattle_Change_Pct: cattleDeltaPct,
      Buffalo_2007: l.buffalo2007,
      Buffalo_2019: l.buffalo2019,
      Buffalo_Change_Pct: buffaloDeltaPct,
      Successor26Units: l.successorDistricts.join('; '),
      GeographyIntegrity: 'Original 13-District Preserved',
    };
  });

  const bridge_crosswalk = DISTRICT_CROSSWALK.map((cw) => ({
    MappingId: cw.mappingId,
    OldDistrictName: cw.oldDistrictName,
    SuccessorDistricts: cw.successorDistricts.join('; '),
    MandalsTransferred: cw.mandalsTransferred,
    AllocationMethod: cw.allocationMethod,
    EffectiveDate: cw.effectiveDate,
    VerificationStatus: cw.verificationStatus,
  }));

  const dim_policy = AP_POLICIES.map((p) => ({
    PolicyId: p.id,
    Title: p.title,
    Authority: p.authority,
    Category: p.category,
    ValidityPeriod: p.validityPeriod,
    Status: p.status,
    TargetRegions: p.targetRegions.join('; '),
    TargetSectors: p.targetSectors.join('; '),
    SourceReference: p.sourceReference,
  }));

  const tables = {
    dim_district,
    fact_district_economy,
    fact_livestock_13,
    bridge_crosswalk,
    dim_policy,
  };

  const datasetSha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify(tables))
    .digest('hex');

  return {
    product: 'VIJAYAAP — Andhra Pradesh Economic Intelligence Platform',
    schemaVersion: '2026.6.0-star',
    generatedAtUtc: new Date().toISOString(),
    dataArchitecture: 'Firebase Firestore + Zero-SQL Semantic Feed',
    datasetSha256,
    tables,
    daxMeasures: POWER_BI_DAX_MEASURES,
    relationships: [
      {
        fromTable: 'fact_district_economy',
        fromColumn: 'DistrictKey',
        toTable: 'dim_district',
        toColumn: 'DistrictKey',
        cardinality: 'Many-to-One (*:1)',
      },
      {
        fromTable: 'bridge_crosswalk',
        fromColumn: 'OldDistrictName',
        toTable: 'fact_livestock_13',
        toColumn: 'OldDistrictName',
        cardinality: 'One-to-One (1:1)',
      },
    ],
  };
}

export function getPowerBiTableData(tableName: PowerBiTableName): {
  datasetSha256: string;
  generatedAtUtc: string;
  rows: Array<Record<string, string | number>>;
} {
  const bundle = buildPowerBiSemanticModel();
  return {
    datasetSha256: bundle.datasetSha256,
    generatedAtUtc: bundle.generatedAtUtc,
    rows: bundle.tables[tableName],
  };
}

function escapeCsvCell(raw: string | number): string {
  const str = String(raw);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function rowsToCsv(rows: Array<Record<string, string | number>>): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCsvCell(row[h] ?? '')).join(',')),
  ];
  return lines.join('\n');
}

export function buildPowerQueryScript(baseUrl: string): string {
  const safeBase = baseUrl.replace(/[^a-zA-Z0-9:/._-]/g, '').replace(/\/+$/, '');
  return `// VIJAYAAP — Andhra Pradesh Economic Intelligence Platform
// Power BI Desktop Power Query (M) Semantic Connector
// Architecture: Zero-SQL REST JSON Star Schema (26 Districts + 13-District Historical Livestock)
// Usage: Power BI Desktop -> Home -> Get Data -> Blank Query -> Advanced Editor -> Paste

let
    BaseUrl = "${safeBase}",
    Source = Json.Document(Web.Contents(BaseUrl & "/api/v1/bi/semantic-model")),
    Tables = Source[tables],
    FactDistrictEconomy = Table.FromRecords(Tables[fact_district_economy]),
    TypedFact = Table.TransformColumnTypes(FactDistrictEconomy, {
        {"DistrictKey", type text},
        {"ReferenceYear", type text},
        {"GDDP_Current_Cr", type number},
        {"GDDP_Constant_Cr", type number},
        {"NDDP_Current_Cr", type number},
        {"PerCapitaIncome_Rs", type number},
        {"Population_Lakhs", type number},
        {"RealGrowth_Pct", type number},
        {"DEI_Score", type number},
        {"DEI_StateRank", Int64.Type},
        {"DiversificationScore", type number},
        {"CompositeRiskScore", type number}
    })
in
    TypedFact

/* -------------------------------------------------------------------------
 * Canonical DAX Measures (Paste into Model View -> New Measure)
 * -------------------------------------------------------------------------
${POWER_BI_DAX_MEASURES.map((m) => ` * [${m.name}] (${m.category}):\n * ${m.formula.replace(/\n/g, '\n * ')}`).join('\n *\n')}
 * ------------------------------------------------------------------------- */
`;
}

export interface PdfBriefOptions {
  includeForecast?: boolean;
  includePolicies?: boolean;
  forecastHorizon?: number;
}

export async function generateDistrictBriefPdfBuffer(
  districtId: string,
  options: PdfBriefOptions = {}
): Promise<{
  buffer: Buffer;
  filename: string;
  sha256: string;
}> {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
  const target = analytics.find((a) => a.district.id === districtId);
  if (!target) {
    throw new Error('DISTRICT_NOT_FOUND');
  }

  const includeForecast = options.includeForecast ?? true;
  const includePolicies = options.includePolicies ?? true;
  const horizon = Math.max(3, Math.min(10, Math.round(options.forecastHorizon ?? 5)));

  const d = target.district;
  const ets = runDistrictEtsWalkForward(d, horizon);
  const matchingPolicies = AP_POLICIES.filter((p) => p.targetRegions.includes(d.region)).slice(0, 4);
  const bundleHash = buildPowerBiSemanticModel().datasetSha256.slice(0, 16);
  const generatedUtc = new Date().toISOString();

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `VIJAYAAP — District Economic Intelligence Brief: ${d.name}`,
        Author: 'VIJAYAAP — Andhra Pradesh Economic Intelligence Platform',
        Subject: `District Economic Brief (${d.code}, ${d.region})`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header Banner
    doc.rect(0, 0, doc.page.width, 92).fill('#0f172a');
    doc.fillColor('#93c5fd').font('Helvetica-Bold').fontSize(9).text(
      'VIJAYAAP — ANDHRA PRADESH ECONOMIC INTELLIGENCE PLATFORM · EXECUTIVE BRIEF',
      48,
      24
    );
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text(
      `${d.name} (${d.code})`,
      48,
      38
    );
    doc.fillColor('#cbd5e1').font('Helvetica').fontSize(9.5).text(
      `${d.region} · HQ: ${d.headquarters} · ${d.mandals} Mandals · Predecessor (13-District): ${d.predecessor13}`,
      48,
      66
    );

    doc.moveDown(3.2);
    doc.fillColor('#0f172a');

    // Section 1: Core KPI Grid
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#1e3a8a').text('1. Core Macroeconomic Performance (2024–25 Calibrated Baseline)');
    doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.7);

    const kpiRows: Array<[string, string, string, string]> = [
      ['GDDP (Current Prices)', formatInrCrore(d.gddpCurrentCr), 'State DEI Rank', `#${target.rank} of 26 (${target.devClass})`],
      ['GDDP (Constant 2011–12)', formatInrCrore(d.gddpConstantCr), 'Composite DEI Score', `${target.deiScore} / 100`],
      ['Per Capita Income', formatInr(d.perCapitaIncomeRs), 'Real Annual Growth', `+${d.realGrowthPct}% (5-Yr CAGR ${d.cagr5YrPct}%)`],
      ['Population & Area', `${d.populationLakhs}L · ${d.areaSqKm} sq km`, 'Composite Risk', `${target.riskLevel} (${target.compositeRiskScore}/100)`],
    ];

    doc.fontSize(9.5);
    for (const [k1, v1, k2, v2] of kpiRows) {
      const y = doc.y;
      doc.font('Helvetica').fillColor('#475569').text(k1, 48, y, { width: 125 });
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(v1, 175, y, { width: 115 });
      doc.font('Helvetica').fillColor('#475569').text(k2, 305, y, { width: 115 });
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(v2, 425, y, { width: 120 });
      doc.moveDown(0.6);
    }

    doc.moveDown(0.6);

    // Section 2: 6-Dimension DEI Breakdown
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#1e3a8a').text('2. Six-Dimension DEI Scorecard & Sectoral Structure');
    doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.7);

    const dims: Array<[string, number]> = [
      ['Economic Output (25%)', target.dimScores.economic],
      ['Agriculture & Livestock (20%)', target.dimScores.agriculture],
      ['Industrial & MSME Base (20%)', target.dimScores.industrial],
      ['Human Development (15%)', target.dimScores.humanDev],
      ['Infrastructure (10%)', target.dimScores.infrastructure],
      ['Market & Port Access (10%)', target.dimScores.marketAccess],
    ];

    for (const [label, score] of dims) {
      const y = doc.y;
      doc.font('Helvetica').fontSize(9.5).fillColor('#334155').text(label, 48, y, { width: 175 });
      doc.rect(230, y + 2, 240, 8).fill('#e2e8f0');
      doc.rect(230, y + 2, Math.max(2, (Math.min(100, score) / 100) * 240), 8).fill('#1d4ed8');
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(`${score.toFixed(1)}`, 480, y, { width: 50, align: 'right' });
      doc.moveDown(0.55);
    }

    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(9.5).fillColor('#334155').text(
      `Sectoral GVA Composition: Agriculture ${d.agricultureSharePct}% · Industry ${d.industrySharePct}% · Services ${d.servicesSharePct}%   |   Diversification Index: ${target.diversificationScore}/100 (HHI: ${target.hhi})   |   Corridor: ${d.corridorTag}`
    );

    doc.moveDown(0.9);

    // Section 3: Phase 4 ETS Walk-Forward Forecast (optional)
    let sectionNum = 3;
    if (includeForecast) {
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#1e3a8a').text(
        `${sectionNum}. Statistical Walk-Forward GDDP Forecast (${horizon}-Year · ${ets.modelName})`
      );
      doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).strokeColor('#cbd5e1').stroke();
      doc.moveDown(0.6);

      doc.font('Helvetica').fontSize(9).fillColor('#475569').text(
        `Expanding-window backtest: MAPE ${ets.backtestMapePct}% (Naive Drift MAPE ${ets.naiveDriftMapePct}%), MAE ₹${ets.backtestMaeCr} Cr, α=${ets.alpha}, β=${ets.beta}, φ=${ets.phi}.`
      );
      doc.moveDown(0.5);

      const forecastRows = ets.series.filter((pt) => pt.type === 'forecast').slice(0, 6);
      const hdrY = doc.y;
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#0f172a');
      doc.text('Year', 48, hdrY, { width: 65 });
      doc.text('Point Forecast (₹ Cr)', 120, hdrY, { width: 130 });
      doc.text('80% Empirical Band', 260, hdrY, { width: 135 });
      doc.text('95% Empirical Band', 405, hdrY, { width: 135 });
      doc.moveDown(0.5);

      for (const pt of forecastRows) {
        const y = doc.y;
        doc.font('Helvetica').fontSize(9).fillColor('#334155');
        doc.text(String(pt.year), 48, y, { width: 65 });
        doc.font('Helvetica-Bold').text(`₹${pt.forecastCr.toLocaleString('en-IN')}`, 120, y, { width: 130 });
        doc.font('Helvetica').text(
          `₹${pt.lower80Cr.toLocaleString('en-IN')} – ₹${pt.upper80Cr.toLocaleString('en-IN')}`,
          260,
          y,
          { width: 135 }
        );
        doc.text(
          `₹${pt.lower95Cr.toLocaleString('en-IN')} – ₹${pt.upper95Cr.toLocaleString('en-IN')}`,
          405,
          y,
          { width: 135 }
        );
        doc.moveDown(0.45);
      }

      doc.moveDown(0.7);
      sectionNum += 1;
    }

    // Section 4: Relevant AP Government Policies (optional)
    if (includePolicies) {
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#1e3a8a').text(
        `${sectionNum}. Applicable AP Government Policy Incentives`
      );
      doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).strokeColor('#cbd5e1').stroke();
      doc.moveDown(0.6);

      for (const pol of matchingPolicies) {
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a').text(`[${pol.id}] ${pol.title}`);
        doc.font('Helvetica').fontSize(8.8).fillColor('#475569').text(
          `${pol.authority} (${pol.validityPeriod}) — ${pol.incentives[0] ?? pol.summary}`
        );
        doc.moveDown(0.4);
      }
    }

    // Provenance Footer
    const footerY = doc.page.height - 76;
    doc.moveTo(48, footerY).lineTo(doc.page.width - 48, footerY).strokeColor('#cbd5e1').stroke();
    doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text(
      `VIJAYAAP · Generated UTC: ${generatedUtc} · Dataset SHA-256: ${bundleHash}… · Reporting Period: 2024–25 Calibrated Baseline (Units: INR Cr, INR/capita, %, 0–100). Limitations: Official SOI/APSAC boundaries, 26-district livestock disaggregation, and district fiscal actuals remain pending official ingestion.`,
      48,
      footerY + 8,
      { width: doc.page.width - 96 }
    );

    doc.end();
  });

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return {
    buffer,
    filename: `vijayaap-district-brief-${d.id}.pdf`,
    sha256,
  };
}

export async function generateExecutiveWorkbookBuffer(regionFilter: 'All' | RegionName = 'All'): Promise<{
  buffer: Buffer;
  filename: string;
  sha256: string;
}> {
  const bundle = buildPowerBiSemanticModel();
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
  const scoped =
    regionFilter === 'All'
      ? analytics
      : analytics.filter((a) => a.district.region === regionFilter);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'VIJAYAAP — Andhra Pradesh Economic Intelligence Platform';
  wb.created = new Date();

  const headerStyle: Partial<ExcelJS.Style> = {
    font: { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } },
    alignment: { vertical: 'middle', horizontal: 'left' },
  };

  // Sheet 1: Executive Summary
  const s1 = wb.addWorksheet('Executive_Summary', { views: [{ state: 'frozen', ySplit: 4 }] });
  s1.addRow(['VIJAYAAP — Andhra Pradesh Economic Intelligence Platform · Executive Workbook']);
  s1.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1E3A8A' } };
  s1.addRow([
    `Region Scope: ${regionFilter}`,
    `Reporting Period: 2024–25 Calibrated Baseline`,
    `Generated UTC: ${bundle.generatedAtUtc}`,
    `Dataset SHA-256: ${bundle.datasetSha256.slice(0, 24)}`,
  ]);
  s1.addRow([]);

  const totalGddp = scoped.reduce((s, a) => s + a.district.gddpCurrentCr, 0);
  const totalPop = scoped.reduce((s, a) => s + a.district.populationLakhs, 0);
  const weightedPci =
    totalPop > 0
      ? scoped.reduce((s, a) => s + a.district.perCapitaIncomeRs * a.district.populationLakhs, 0) /
        totalPop
      : 0;
  const meanGrowth = scoped.reduce((s, a) => s + a.district.realGrowthPct, 0) / Math.max(1, scoped.length);
  const meanDei = scoped.reduce((s, a) => s + a.deiScore, 0) / Math.max(1, scoped.length);

  const kpiHdr = s1.addRow(['Metric', 'Value', 'Unit / Basis', 'Source, Methodology & Limitations']);
  kpiHdr.eachCell((c) => Object.assign(c, headerStyle));
  s1.addRow(['Districts Covered', scoped.length, 'Count', `Filtered geography scope (${regionFilter})`]);
  s1.addRow(['Aggregate GDDP (Current)', Math.round(totalGddp), 'INR Crore', '2024–25 calibrated baseline (DS-001 structure)']);
  s1.addRow(['Weighted Per Capita Income', Math.round(weightedPci), 'INR / Annum', 'Population-weighted NDDP per capita']);
  s1.addRow(['Mean Real Growth Rate', Number(meanGrowth.toFixed(2)), '% YoY', 'Constant 2011–12 price basis (DS-003 deflator standard)']);
  s1.addRow(['Mean Composite DEI Score', Number(meanDei.toFixed(2)), '0–100 Scale', 'Derived 6-dimension min-max weighted index']);
  s1.addRow([
    'External Data Limitations',
    'Pending Ingestion',
    'Governance Note',
    'Official SOI/APSAC boundaries, 26-district livestock disaggregation, and district-level fiscal actuals are not fabricated.',
  ]);
  s1.columns = [{ width: 30 }, { width: 22 }, { width: 22 }, { width: 64 }];

  // Sheet 2: 26-District Metrics
  const s2 = wb.addWorksheet('District_Metrics', { views: [{ state: 'frozen', ySplit: 1 }] });
  const s2Cols = [
    { header: 'Rank', key: 'rank', width: 8 },
    { header: 'District', key: 'name', width: 26 },
    { header: 'Code', key: 'code', width: 8 },
    { header: 'Region', key: 'region', width: 16 },
    { header: 'GDDP Current (Cr)', key: 'gddpCurrentCr', width: 18 },
    { header: 'GDDP Constant (Cr)', key: 'gddpConstantCr', width: 18 },
    { header: 'Per Capita (INR)', key: 'pci', width: 16 },
    { header: 'Real Growth (%)', key: 'growth', width: 15 },
    { header: 'Agri (%)', key: 'agri', width: 11 },
    { header: 'Ind (%)', key: 'ind', width: 11 },
    { header: 'Serv (%)', key: 'serv', width: 11 },
    { header: 'DEI Score', key: 'dei', width: 12 },
    { header: 'Class', key: 'devClass', width: 22 },
    { header: 'Diversification', key: 'div', width: 15 },
    { header: 'Risk Score', key: 'risk', width: 12 },
  ];
  s2.columns = s2Cols;
  s2.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  for (const a of scoped) {
    s2.addRow({
      rank: a.rank,
      name: a.district.name,
      code: a.district.code,
      region: a.district.region,
      gddpCurrentCr: a.district.gddpCurrentCr,
      gddpConstantCr: a.district.gddpConstantCr,
      pci: a.district.perCapitaIncomeRs,
      growth: a.district.realGrowthPct,
      agri: a.district.agricultureSharePct,
      ind: a.district.industrySharePct,
      serv: a.district.servicesSharePct,
      dei: a.deiScore,
      devClass: a.devClass,
      div: a.diversificationScore,
      risk: a.compositeRiskScore,
    });
  }

  // Sheet 3: Power BI Star Schema Fact Table
  const s3 = wb.addWorksheet('PowerBI_Fact_Economy', { views: [{ state: 'frozen', ySplit: 1 }] });
  const factRows = bundle.tables.fact_district_economy;
  if (factRows.length > 0) {
    const keys = Object.keys(factRows[0]);
    s3.columns = keys.map((k) => ({ header: k, key: k, width: Math.max(14, k.length + 3) }));
    s3.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
    for (const r of factRows) s3.addRow(r);
  }

  // Sheet 4: Historical 13-District Livestock Census (Preserved Geography)
  const s4 = wb.addWorksheet('Historical_Livestock_13', { views: [{ state: 'frozen', ySplit: 1 }] });
  const lvsRows = bundle.tables.fact_livestock_13;
  if (lvsRows.length > 0) {
    const keys = Object.keys(lvsRows[0]);
    s4.columns = keys.map((k) => ({ header: k, key: k, width: Math.max(15, k.length + 4) }));
    s4.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
    for (const r of lvsRows) s4.addRow(r);
  }

  // Sheet 5: Data Governance & Provenance Registry
  const s5 = wb.addWorksheet('Governance_Provenance', { views: [{ state: 'frozen', ySplit: 1 }] });
  s5.columns = [
    { header: 'Source ID', key: 'id', width: 12 },
    { header: 'Dataset Name', key: 'name', width: 34 },
    { header: 'Organisation', key: 'organisation', width: 28 },
    { header: 'Reference Period', key: 'referencePeriod', width: 18 },
    { header: 'Status', key: 'status', width: 24 },
    { header: 'Verification Note', key: 'note', width: 48 },
  ];
  s5.getRow(1).eachCell((c) => Object.assign(c, headerStyle));
  for (const ds of DATA_SOURCE_REGISTRY) {
    s5.addRow({
      id: ds.id,
      name: ds.name,
      organisation: ds.publisher,
      referencePeriod: ds.referenceYear,
      status: ds.status,
      note: `${ds.geography} · ${ds.intendedUse}`,
    });
  }

  const rawBuf = await wb.xlsx.writeBuffer();
  const buffer = Buffer.isBuffer(rawBuf) ? rawBuf : Buffer.from(rawBuf as ArrayBuffer);
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const slug = regionFilter.toLowerCase().replace(/\s+/g, '-');

  return {
    buffer,
    filename: `vijayaap-executive-workbook-${slug}.xlsx`,
    sha256,
  };
}

export interface CabinetDossierOptions {
  totalBudgetCr?: number;
  allocationStrategy?: AllocationStrategy;
  equityWeight?: number;
  shockPreset?: ShockPresetId;
  spatialContagionRho?: number;
  spotlightDistrictId?: string;
  includeSpotlightPage?: boolean;
}

export async function generateCabinetDossierPdfBuffer(
  options: CabinetDossierOptions = {}
): Promise<{
  buffer: Buffer;
  filename: string;
  sha256: string;
  pageCount: number;
}> {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
  const totalBudgetCr = Math.max(5000, Math.min(100_000, options.totalBudgetCr ?? 25_000));
  const allocationStrategy = options.allocationStrategy ?? 'balanced_pareto';
  const equityWeight = Math.max(0, Math.min(1, options.equityWeight ?? 0.45));
  const shockPreset = options.shockPreset ?? 'bay_cyclone';
  const spatialContagionRho = Math.max(0, Math.min(0.45, options.spatialContagionRho ?? 0.28));
  const includeSpotlight = options.includeSpotlightPage ?? true;

  const spotlight =
    analytics.find((a) => a.district.id === options.spotlightDistrictId) ?? analytics[0];

  const budgetOpt = optimizeStateCapitalAllocation(analytics, {
    totalBudgetCr,
    strategy: allocationStrategy,
    equityWeight,
  });

  const stress = runMacroShockStressTest(analytics, {
    preset: shockPreset,
    spatialContagionRho,
  });

  const totalStateGddp = analytics.reduce((s, a) => s + a.district.gddpCurrentCr, 0);
  const totalPop = analytics.reduce((s, a) => s + a.district.populationLakhs, 0);
  const weightedPci = Math.round(
    analytics.reduce((s, a) => s + a.district.perCapitaIncomeRs * a.district.populationLakhs, 0) /
      Math.max(1, totalPop)
  );
  const avgGrowth =
    analytics.reduce((s, a) => s + a.district.realGrowthPct, 0) / Math.max(1, analytics.length);

  const sortedByRank = [...analytics].sort((a, b) => a.rank - b.rank);
  const top5 = sortedByRank.slice(0, 5);
  const priority5 = sortedByRank.slice(-5).reverse();

  const bundleHash = buildPowerBiSemanticModel().datasetSha256.slice(0, 16);
  const generatedUtc = new Date().toISOString();
  const pageCount = includeSpotlight ? 4 : 3;

  const drawFooter = (doc: PDFKit.PDFDocument, pageNum: number) => {
    const footerY = doc.page.height - 64;
    doc.moveTo(48, footerY).lineTo(doc.page.width - 48, footerY).strokeColor('#cbd5e1').stroke();
    doc.font('Helvetica').fontSize(7.2).fillColor('#64748b').text(
      `VIJAYAAP — Andhra Pradesh Economic Intelligence Platform · Cabinet Dossier · Page ${pageNum} of ${pageCount} · UTC ${generatedUtc.slice(0, 19)}Z · Dataset SHA-256: ${bundleHash}…\n2024–25 Calibrated Baseline & Conditional Simulations. Limitations: Official SOI/APSAC boundaries, 26-district livestock disaggregation & district fiscal actuals pending official ingestion.`,
      48,
      footerY + 6,
      { width: doc.page.width - 96 }
    );
  };

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: 'VIJAYAAP — Andhra Pradesh Statewide Executive Cabinet Dossier',
        Author: 'VIJAYAAP — Andhra Pradesh Economic Intelligence Platform',
        Subject: 'Statewide Macroeconomics, KKT Capital Allocation & Macro-Shock Stress Dossier',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // ================= PAGE 1: STATEWIDE MACRO OVERVIEW =================
    doc.rect(0, 0, doc.page.width, 96).fill('#0f172a');
    doc.fillColor('#93c5fd').font('Helvetica-Bold').fontSize(9).text(
      'VIJAYAAP — ANDHRA PRADESH ECONOMIC INTELLIGENCE PLATFORM · CABINET DOSSIER',
      48,
      24
    );
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(19).text(
      '26-District Macroeconomic, Capital & Resilience Briefing',
      48,
      40
    );
    doc.fillColor('#cbd5e1').font('Helvetica').fontSize(9).text(
      `Prepared ${generatedUtc.slice(0, 10)} · CAPEX Plan ${formatInrCrore(totalBudgetCr)} (${allocationStrategy}) · Stress Scenario: ${shockPreset}`,
      48,
      68
    );

    doc.moveDown(3.3);
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#1e3a8a').text(
      '1. State Macroeconomic Aggregates (2024–25 Calibrated Baseline)'
    );
    doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.7);

    const stateKpis: Array<[string, string, string, string]> = [
      ['Aggregate State GDDP', formatInrCrore(Math.round(totalStateGddp)), 'Total Districts / Regions', '26 Districts · 3 Macro-Regions'],
      ['Weighted Per Capita Income', formatInr(weightedPci), 'Baseline PCI Gini Index', budgetOpt.baselinePciGini.toFixed(4)],
      ['Mean District Real Growth', `+${avgGrowth.toFixed(2)}%`, 'Top-to-Bottom PCI Spread', `${budgetOpt.topToBottomPciRatioBefore.toFixed(2)}x`],
      ['Total Population', `${totalPop.toFixed(1)} Lakhs`, 'Dataset Provenance Hash', `${bundleHash}…`],
    ];
    doc.fontSize(9.5);
    for (const [k1, v1, k2, v2] of stateKpis) {
      const y = doc.y;
      doc.font('Helvetica').fillColor('#475569').text(k1, 48, y, { width: 135 });
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(v1, 185, y, { width: 110 });
      doc.font('Helvetica').fillColor('#475569').text(k2, 305, y, { width: 125 });
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(v2, 435, y, { width: 112 });
      doc.moveDown(0.6);
    }

    doc.moveDown(0.8);
    doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#1e3a8a').text('2. Top 5 Leading Growth Poles (by DEI Rank)');
    doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.6);

    const drawMiniLeaderboard = (rows: typeof top5) => {
      const hY = doc.y;
      doc.font('Helvetica-Bold').fontSize(8.8).fillColor('#0f172a');
      doc.text('Rank & District', 48, hY, { width: 160 });
      doc.text('Region', 212, hY, { width: 95 });
      doc.text('GDDP (Cr)', 310, hY, { width: 80, align: 'right' });
      doc.text('PCI (₹)', 395, hY, { width: 75, align: 'right' });
      doc.text('DEI', 475, hY, { width: 65, align: 'right' });
      doc.moveDown(0.5);
      for (const a of rows) {
        const y = doc.y;
        doc.font('Helvetica').fontSize(8.8).fillColor('#334155');
        doc.text(`#${a.rank} ${a.district.name}`, 48, y, { width: 160 });
        doc.text(a.district.region, 212, y, { width: 95 });
        doc.text(formatInrCrore(a.district.gddpCurrentCr), 310, y, { width: 80, align: 'right' });
        doc.text(formatInr(a.district.perCapitaIncomeRs), 395, y, { width: 75, align: 'right' });
        doc.font('Helvetica-Bold').fillColor('#0f172a').text(`${a.deiScore.toFixed(1)} (${a.devClass})`, 475, y, { width: 65, align: 'right' });
        doc.moveDown(0.45);
      }
    };

    drawMiniLeaderboard(top5);
    doc.moveDown(0.8);
    doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#1e3a8a').text('3. Priority Convergence Districts (Bottom 5 by DEI)');
    doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.6);
    drawMiniLeaderboard(priority5);
    drawFooter(doc, 1);

    // ================= PAGE 2: PHASE 8 KKT CAPITAL ALLOCATION =================
    doc.addPage();
    doc.font('Helvetica-Bold').fontSize(14).fillColor('#0f172a').text(
      'Section II — Statewide KKT Capital Allocation Plan'
    );
    doc.font('Helvetica').fontSize(9.2).fillColor('#475569').text(
      `Envelope: ${formatInrCrore(budgetOpt.totalBudgetCr)} · Strategy: ${budgetOpt.strategy} · Equity Weight λ = ${Math.round(budgetOpt.effectiveEquityWeight * 100)}%`
    );
    doc.moveTo(48, doc.y + 5).lineTo(doc.page.width - 48, doc.y + 5).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.9);

    const optKpis: Array<[string, string, string, string]> = [
      ['5-Yr Incremental GDDP', `+${formatInrCrore(budgetOpt.totalIncrementalGddpCr)}`, 'Portfolio BCR', `${budgetOpt.portfolioBcr.toFixed(2)}x`],
      ['Post-Allocation PCI Gini', budgetOpt.postAllocationPciGini.toFixed(4), 'Gini Compression', `${budgetOpt.giniReductionBps >= 0 ? '-' : '+'}${Math.abs(budgetOpt.giniReductionBps)} bps`],
      ['Est. Direct & Indirect Jobs', budgetOpt.totalEstimatedJobs.toLocaleString('en-IN'), 'Post Top/Bottom PCI', `${budgetOpt.topToBottomPciRatioAfter.toFixed(2)}x`],
    ];
    doc.fontSize(9.5);
    for (const [k1, v1, k2, v2] of optKpis) {
      const y = doc.y;
      doc.font('Helvetica').fillColor('#475569').text(k1, 48, y, { width: 135 });
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(v1, 185, y, { width: 110 });
      doc.font('Helvetica').fillColor('#475569').text(k2, 305, y, { width: 125 });
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(v2, 435, y, { width: 112 });
      doc.moveDown(0.55);
    }

    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#1e3a8a').text('Macro-Region Allocation Summary');
    doc.moveDown(0.4);
    for (const reg of budgetOpt.regionalSummary) {
      doc.font('Helvetica').fontSize(9).fillColor('#334155').text(
        `• ${reg.region} (${reg.districtCount} districts): Allocated ${formatInrCrore(reg.allocatedCr)} (${reg.budgetSharePct}% vs ${reg.baselineGddpSharePct}% GDDP share) · +${formatInrCrore(reg.projected5YrDeltaGddpCr)} 5-yr GDDP · BCR ${reg.avgBcr.toFixed(2)}x`
      );
      doc.moveDown(0.3);
    }

    doc.moveDown(0.7);
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#1e3a8a').text('Top 10 District CAPEX Allocations');
    doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.55);

    const optHdrY = doc.y;
    doc.font('Helvetica-Bold').fontSize(8.6).fillColor('#0f172a');
    doc.text('District', 48, optHdrY, { width: 135 });
    doc.text('Region', 186, optHdrY, { width: 85 });
    doc.text('CAPEX (Cr)', 275, optHdrY, { width: 70, align: 'right' });
    doc.text('Share', 348, optHdrY, { width: 42, align: 'right' });
    doc.text('5-Yr ΔGDDP', 395, optHdrY, { width: 75, align: 'right' });
    doc.text('BCR', 475, optHdrY, { width: 35, align: 'right' });
    doc.text('Jobs', 512, optHdrY, { width: 38, align: 'right' });
    doc.moveDown(0.5);

    for (const row of budgetOpt.allocations.slice(0, 10)) {
      const y = doc.y;
      doc.font('Helvetica').fontSize(8.5).fillColor('#334155');
      doc.text(row.districtName, 48, y, { width: 135 });
      doc.text(row.region, 186, y, { width: 85 });
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(formatInrCrore(row.allocatedCr), 275, y, { width: 70, align: 'right' });
      doc.font('Helvetica').fillColor('#334155').text(`${row.budgetSharePct.toFixed(1)}%`, 348, y, { width: 42, align: 'right' });
      doc.text(formatInrCrore(row.projected5YrDeltaGddpCr), 395, y, { width: 75, align: 'right' });
      doc.text(`${row.benefitCostRatio.toFixed(2)}x`, 475, y, { width: 35, align: 'right' });
      doc.text(row.estimatedJobs.toLocaleString('en-IN'), 512, y, { width: 38, align: 'right' });
      doc.moveDown(0.45);
    }
    drawFooter(doc, 2);

    // ================= PAGE 3: PHASE 9 MACRO-SHOCK STRESS TEST =================
    doc.addPage();
    doc.font('Helvetica-Bold').fontSize(14).fillColor('#0f172a').text(
      'Section III — Spatial Macro-Shock & Resilience Stress Test'
    );
    doc.font('Helvetica').fontSize(9.2).fillColor('#475569').text(
      `Scenario: ${stress.preset} · Epicenter: ${stress.params.targetRegion} · Spatial Contagion ρ = ${stress.params.spatialContagionRho.toFixed(2)}`
    );
    doc.moveTo(48, doc.y + 5).lineTo(doc.page.width - 48, doc.y + 5).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.9);

    const stKpis: Array<[string, string, string, string]> = [
      ['Statewide GDDP at Risk', formatInrCrore(stress.totalGddpAtRiskCr), 'State GDDP Drawdown', `-${stress.stateGddpLossPct.toFixed(2)}%`],
      ['2-Hop Spatial Spillover', formatInrCrore(stress.totalSpilloverLossCr), 'Spillover Share', `${stress.spilloverSharePct.toFixed(1)}% of total`],
      ['Fiscal Stabilization Relief', formatInrCrore(stress.totalReliefPackageCr), 'Weighted Recovery', `${stress.avgRecoveryMonths.toFixed(1)} months`],
    ];
    doc.fontSize(9.5);
    for (const [k1, v1, k2, v2] of stKpis) {
      const y = doc.y;
      doc.font('Helvetica').fillColor('#475569').text(k1, 48, y, { width: 135 });
      doc.font('Helvetica-Bold').fillColor('#b91c1c').text(v1, 185, y, { width: 110 });
      doc.font('Helvetica').fillColor('#475569').text(k2, 305, y, { width: 125 });
      doc.font('Helvetica-Bold').fillColor('#0f172a').text(v2, 435, y, { width: 112 });
      doc.moveDown(0.55);
    }

    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#1e3a8a').text('Macro-Region Shock Exposure');
    doc.moveDown(0.4);
    for (const reg of stress.regionalSummary) {
      doc.font('Helvetica').fontSize(9).fillColor('#334155').text(
        `• ${reg.region}: Total Loss ${formatInrCrore(reg.totalLossCr)} (-${reg.totalLossPct.toFixed(2)}%) · Direct ${formatInrCrore(reg.directLossCr)} + Spillover ${formatInrCrore(reg.spilloverLossCr)} · Relief ${formatInrCrore(reg.reliefNeedCr)}`
      );
      doc.moveDown(0.3);
    }

    doc.moveDown(0.7);
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#1e3a8a').text('Top 10 Most Exposed Districts');
    doc.moveTo(48, doc.y + 3).lineTo(doc.page.width - 48, doc.y + 3).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.55);

    const stHdrY = doc.y;
    doc.font('Helvetica-Bold').fontSize(8.6).fillColor('#0f172a');
    doc.text('District', 48, stHdrY, { width: 130 });
    doc.text('Severity', 182, stHdrY, { width: 58 });
    doc.text('Direct (Cr)', 244, stHdrY, { width: 65, align: 'right' });
    doc.text('Spillover', 312, stHdrY, { width: 62, align: 'right' });
    doc.text('Total Risk', 378, stHdrY, { width: 68, align: 'right' });
    doc.text('Resilience', 450, stHdrY, { width: 48, align: 'right' });
    doc.text('Relief', 502, stHdrY, { width: 48, align: 'right' });
    doc.moveDown(0.5);

    for (const row of stress.districts.slice(0, 10)) {
      const y = doc.y;
      doc.font('Helvetica').fontSize(8.5).fillColor('#334155');
      doc.text(row.districtName, 48, y, { width: 130 });
      doc.font('Helvetica-Bold').fillColor(row.severityTier === 'Severe' ? '#b91c1c' : '#334155').text(row.severityTier, 182, y, { width: 58 });
      doc.font('Helvetica').fillColor('#334155').text(formatInrCrore(row.directLossCr), 244, y, { width: 65, align: 'right' });
      doc.text(formatInrCrore(row.spilloverLossCr), 312, y, { width: 62, align: 'right' });
      doc.font('Helvetica-Bold').fillColor('#b91c1c').text(formatInrCrore(row.totalLossCr), 378, y, { width: 68, align: 'right' });
      doc.font('Helvetica').fillColor('#334155').text(`${row.resilienceScore.toFixed(0)}/100`, 450, y, { width: 48, align: 'right' });
      doc.text(formatInrCrore(row.reliefNeedCr), 502, y, { width: 48, align: 'right' });
      doc.moveDown(0.45);
    }
    drawFooter(doc, 3);

    // ================= PAGE 4 (OPTIONAL): SPOTLIGHT DISTRICT DEEP-DIVE =================
    if (includeSpotlight) {
      const sd = spotlight.district;
      const ets = runDistrictEtsWalkForward(sd, 5);
      const policies = AP_POLICIES.filter((p) => p.targetRegions.includes(sd.region)).slice(0, 4);

      doc.addPage();
      doc.font('Helvetica-Bold').fontSize(14).fillColor('#0f172a').text(
        `Section IV — Spotlight District Deep-Dive: ${sd.name} (${sd.code})`
      );
      doc.font('Helvetica').fontSize(9.2).fillColor('#475569').text(
        `${sd.region} · DEI Rank #${spotlight.rank}/26 (${spotlight.devClass}, DEI ${spotlight.deiScore}) · Corridor: ${sd.corridorTag}`
      );
      doc.moveTo(48, doc.y + 5).lineTo(doc.page.width - 48, doc.y + 5).strokeColor('#cbd5e1').stroke();
      doc.moveDown(0.9);

      const dims: Array<[string, number]> = [
        ['Economic Output (25%)', spotlight.dimScores.economic],
        ['Agriculture & Livestock (20%)', spotlight.dimScores.agriculture],
        ['Industrial & MSME Base (20%)', spotlight.dimScores.industrial],
        ['Human Development (15%)', spotlight.dimScores.humanDev],
        ['Infrastructure (10%)', spotlight.dimScores.infrastructure],
        ['Market & Port Access (10%)', spotlight.dimScores.marketAccess],
      ];
      for (const [label, score] of dims) {
        const y = doc.y;
        doc.font('Helvetica').fontSize(9).fillColor('#334155').text(label, 48, y, { width: 175 });
        doc.rect(230, y + 2, 240, 8).fill('#e2e8f0');
        doc.rect(230, y + 2, Math.max(2, (Math.min(100, score) / 100) * 240), 8).fill('#0284c7');
        doc.font('Helvetica-Bold').fillColor('#0f172a').text(`${score.toFixed(1)}`, 480, y, { width: 50, align: 'right' });
        doc.moveDown(0.5);
      }

      doc.moveDown(0.8);
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#1e3a8a').text(
        `Phase 4 Holt Damped-Trend ETS 5-Year Forecast (MAPE ${ets.backtestMapePct}%)`
      );
      doc.moveDown(0.45);
      for (const pt of ets.series.filter((p) => p.type === 'forecast').slice(0, 5)) {
        doc.font('Helvetica').fontSize(8.8).fillColor('#334155').text(
          `• ${pt.year}: Point Forecast ₹${pt.forecastCr.toLocaleString('en-IN')} Cr  |  80% Band: ₹${pt.lower80Cr.toLocaleString('en-IN')}–₹${pt.upper80Cr.toLocaleString('en-IN')} Cr  |  95% Band: ₹${pt.lower95Cr.toLocaleString('en-IN')}–₹${pt.upper95Cr.toLocaleString('en-IN')} Cr`
        );
        doc.moveDown(0.3);
      }

      doc.moveDown(0.8);
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#1e3a8a').text('Applicable AP Government Policies');
      doc.moveDown(0.45);
      for (const pol of policies) {
        doc.font('Helvetica-Bold').fontSize(9).fillColor('#0f172a').text(`[${pol.id}] ${pol.title}`);
        doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(
          `${pol.authority} (${pol.validityPeriod}) — ${pol.incentives[0] ?? pol.summary}`
        );
        doc.moveDown(0.35);
      }
      drawFooter(doc, 4);
    }

    doc.end();
  });

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return {
    buffer,
    filename: `vijayaap-cabinet-dossier-${allocationStrategy}-${shockPreset}.pdf`,
    sha256,
    pageCount,
  };
}

