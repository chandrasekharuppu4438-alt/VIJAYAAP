import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createCh7ServiceContext } from '../../ch7/api/ch7Router';
import {
  getDefaultScenarioConfig,
  runInvestmentScenarioModel,
} from '../../ch7/engines/scenarioModellingEngine';

const ROOT = process.cwd();

function sha256File(absPath: string): { sha256: string; bytes: number } {
  const buf = fs.readFileSync(absPath);
  return {
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    bytes: buf.length,
  };
}

function parseCsvLines(content: string): string[][] {
  const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
  return lines.map((line) => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  });
}

function computeGini(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      num += Math.abs(sorted[i] - sorted[j]);
    }
  }
  return Math.round((num / (2 * n * n * mean)) * 1000) / 1000;
}

function main() {
  // 1. Independently verify v6.0.0 manifest raw checksums directly on disk
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'ch6/data/snapshots/v6.0.0-snapshot-manifest.json'), 'utf8')
  );
  const rawManifestEntries = manifest.datasets.filter((d: any) => d.layer === 'raw');
  const rawChecksumVerification = rawManifestEntries.map((entry: any) => {
    const abs = path.join(ROOT, entry.relativePath);
    const exists = fs.existsSync(abs);
    const actual = exists ? sha256File(abs) : { sha256: 'MISSING', bytes: 0 };
    return {
      datasetId: entry.datasetId,
      relativePath: entry.relativePath,
      expectedBytes: entry.bytes,
      actualBytes: actual.bytes,
      expectedSha256: entry.sha256,
      actualSha256: actual.sha256,
      matches: exists && actual.sha256 === entry.sha256 && actual.bytes === entry.bytes,
    };
  });
  const uniqueRawFiles = new Set(rawManifestEntries.map((e: any) => e.relativePath)).size;

  // 2. Independently verify raw LGD CSVs (State Code 28 = Andhra Pradesh)
  const lgdDistRows = parseCsvLines(
    fs.readFileSync(path.join(ROOT, 'ch6/data/raw/lgd_districts_india.csv'), 'utf8')
  );
  const lgdDistHdr = lgdDistRows[0].map((h) => h.toLowerCase());
  const stateIdxD = lgdDistHdr.findIndex((h) => h.includes('state') && h.includes('code'));
  const apLgdDistricts = lgdDistRows.slice(1).filter((r) => r[stateIdxD] === '28');

  const lgdSubRows = parseCsvLines(
    fs.readFileSync(path.join(ROOT, 'ch6/data/raw/lgd_subdistricts_india.csv'), 'utf8')
  );
  const lgdSubHdr = lgdSubRows[0].map((h) => h.toLowerCase());
  const stateIdxS = lgdSubHdr.findIndex((h) => h.includes('state') && h.includes('code'));
  const apLgdSubdistricts = lgdSubRows.slice(1).filter((r) => r[stateIdxS] === '28');

  const lgdVilRows = parseCsvLines(
    fs.readFileSync(path.join(ROOT, 'ch6/data/raw/lgd_ap_26dist_villages.csv'), 'utf8')
  );
  const apLgdVillagesCount = lgdVilRows.length - 1;

  // 3. Independently verify raw GeoJSON feature counts
  const raw26Geo = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'ch6/data/raw/datta07_ap_26_districts.geojson'), 'utf8')
  );
  const raw13Geo = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'ch6/data/raw/datta07_ap_13_districts.geojson'), 'utf8')
  );
  const rawSubGeo = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'ch6/data/raw/datta07_ap_subdistricts_mandals.geojson'), 'utf8')
  );
  const dissolved26Geo = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'ch6/data/cleaned/ap_26_districts_dissolved_epsg4326.geojson'), 'utf8')
  );

  // 4. Independently verify raw DES GDDP & Livestock JSON files
  const cleanedGddp = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'ch6/data/cleaned/ap_26_districts_gddp_2023_24.json'), 'utf8')
  );
  const independentGddpSum = cleanedGddp.reduce((s: number, d: any) => s + Number(d.nominalGddpCr), 0);
  const independentPopSumLakhs = cleanedGddp.reduce(
    (s: number, d: any) => s + Number(d.nominalGddpCr) * 100 / Number(d.perCapitaGdpRs),
    0
  );
  const independentWeightedPci = Math.round((independentGddpSum * 100) / independentPopSumLakhs);
  const independentPciList = cleanedGddp.map((d: any) => Number(d.perCapitaGdpRs));
  const independentGini = computeGini(independentPciList);
  const independentMaxPci = Math.max(...independentPciList);
  const independentMinPci = Math.min(...independentPciList);
  const independentPciRatio = Math.round((independentMaxPci / independentMinPci) * 100) / 100;

  const rawLivestock = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'ch6/data/raw/dahd_ap_livestock_census_verified.json'), 'utf8')
  );
  const rawLiv13Rows = rawLivestock.districts13Census2019 ?? [];
  const independentLiv13Sum = rawLiv13Rows.reduce(
    (s: number, r: any) => s + Number(r.cattle) + Number(r.buffalo) + Number(r.sheep) + Number(r.goat),
    0
  );
  const independentLiv13BySpecies = {
    cattle: rawLiv13Rows.reduce((s: number, r: any) => s + Number(r.cattle), 0),
    buffalo: rawLiv13Rows.reduce((s: number, r: any) => s + Number(r.buffalo), 0),
    sheep: rawLiv13Rows.reduce((s: number, r: any) => s + Number(r.sheep), 0),
    goat: rawLiv13Rows.reduce((s: number, r: any) => s + Number(r.goat), 0),
  };

  // 5. Compare directly against Chapter 7 engines
  const ctx = createCh7ServiceContext(ROOT);
  const ch7GddpSum = ctx.profiles.reduce((s, p) => s + (p.gddp2023_24Cr.value ?? 0), 0);
  const ch7GazetteMandalsSum = ctx.profiles.reduce((s, p) => s + p.gazetteMandals2022, 0);
  const ch7VillagesSum = ctx.profiles.reduce((s, p) => s + p.lgdVillagesCount, 0);
  const ch7Liv13Sum = ctx.livestock.original13District2019.reduce(
    (s, r) => s + r.totalMajorLivestock2019,
    0
  );

  // 6. Independent compound-growth formula check for Scenario Baseline (FY24 end = 2024 => t=10 for 2034, t=23 for 2047)
  const targets = ctx.profiles.map((p) => ({
    districtId: p.districtId,
    districtName: p.districtName,
    base2023_24GddpCr: p.gddp2023_24Cr.value ?? 0,
    region: p.region,
  }));
  const baseSim = runInvestmentScenarioModel(
    getDefaultScenarioConfig('Baseline', 'all-26', 'industrial_manufacturing'),
    targets
  );
  const independentNoIntervention2034_t10 = Math.round(independentGddpSum * Math.pow(1 + 0.078, 10));
  const independentNoIntervention2047_t23 = Math.round(independentGddpSum * Math.pow(1 + 0.078, 23));
  const independentNoIntervention2034_t11 = Math.round(independentGddpSum * Math.pow(1 + 0.078, 11));
  const independentNoIntervention2047_t24 = Math.round(independentGddpSum * Math.pow(1 + 0.078, 24));

  // 7. Independent 10-factor weighted-sum verification on every district
  const weightDiscrepancies: Array<{ district: string; reported: number; recomputed: number }> = [];
  for (const r of ctx.prioritization.districtRankings) {
    const recomputed =
      Math.round(
        r.criterionBreakdown.reduce((s, c) => s + (c.normalizedScore * c.weightPct) / 100, 0) * 10
      ) / 10;
    if (Math.abs(recomputed - r.districtInvestmentPriorityIndex) > 0.11) {
      weightDiscrepancies.push({
        district: r.districtName,
        reported: r.districtInvestmentPriorityIndex,
        recomputed,
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        rawManifestAudit: {
          totalRawEntries: rawChecksumVerification.length,
          uniquePhysicalRawFiles: uniqueRawFiles,
          allMatched: rawChecksumVerification.every((r: any) => r.matches),
          entries: rawChecksumVerification,
        },
        rawGeographyAudit: {
          raw26FeatureParts: raw26Geo.features.length,
          dissolved26Features: dissolved26Geo.features.length,
          raw13Features: raw13Geo.features.length,
          rawSubdistrictPolygons: rawSubGeo.features.length,
          apLgdDistrictsRawCsv: apLgdDistricts.length,
          apLgdSubdistrictsRawCsv: apLgdSubdistricts.length,
          apLgdVillagesRawCsv: apLgdVillagesCount,
          ch7GazetteMandalsSum,
          ch7VillagesSum,
        },
        economicReconciliation: {
          independentGddpSum,
          ch7GddpSum,
          gddpMatch: independentGddpSum === ch7GddpSum,
          independentWeightedPci,
          ch7StateAvgPci: ctx.store.advancedIntelligence.economicComparison2023_24.stateAvgPerCapitaRs,
          independentGini,
          ch7Gini: ctx.store.advancedIntelligence.economicComparison2023_24.districtPciGini,
          independentPciRatio,
          ch7PciRatio: ctx.store.advancedIntelligence.economicComparison2023_24.pciMaxToMinRatio,
          independentLiv13Rows: rawLiv13Rows.length,
          independentLiv13BySpecies,
          independentLiv13Sum,
          ch7Liv13Sum,
          livestockMatch: independentLiv13Sum === ch7Liv13Sum,
        },
        scenarioFormulaAudit: {
          independentNoIntervention2034_t10,
          engineNoIntervention2034: baseSim.projection2034.baselineWithoutInterventionCr,
          exactMatch_t10: independentNoIntervention2034_t10 === baseSim.projection2034.baselineWithoutInterventionCr,
          independentNoIntervention2047_t23,
          engineNoIntervention2047: baseSim.projection2047.baselineWithoutInterventionCr,
          exactMatch_t23: independentNoIntervention2047_t23 === baseSim.projection2047.baselineWithoutInterventionCr,
          comparisonNote_t11_2034: independentNoIntervention2034_t11,
          comparisonNote_t24_2047: independentNoIntervention2047_t24,
        },
        scoringReproducibility: {
          districtsChecked: ctx.prioritization.districtRankings.length,
          weightDiscrepancies,
          exactZeroDiscrepancy: weightDiscrepancies.length === 0,
        },
      },
      null,
      2
    )
  );
}

main();
