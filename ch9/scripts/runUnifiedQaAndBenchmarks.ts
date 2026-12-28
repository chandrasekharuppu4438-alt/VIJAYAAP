import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { performance } from 'node:perf_hooks';
import { createUnifiedApp } from '../server/unifiedServer.ts';

const WORKSPACE_ROOT = process.cwd();
const SCREENSHOTS_DIR = path.resolve(WORKSPACE_ROOT, 'ch9/screenshots');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

function percentile(values: number[], pct: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((pct / 100) * sorted.length));
  return Number(sorted[idx].toFixed(1));
}

async function runPerformanceAndBrowserQa() {
  const bootStart = performance.now();
  const { app } = createUnifiedApp({
    workspaceRoot: WORKSPACE_ROOT,
    v2RateLimitMax: 1000,
  });

  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const bootMs = Number((performance.now() - bootStart).toFixed(1));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  // 1. Measure bundle sizes in ch9/dist
  const distAssetsDir = path.resolve(WORKSPACE_ROOT, 'ch9/dist/assets');
  const assetSizes = fs.existsSync(distAssetsDir)
    ? fs
        .readdirSync(distAssetsDir)
        .map((name) => ({
          name,
          bytes: fs.statSync(path.join(distAssetsDir, name)).size,
        }))
        .sort((a, b) => b.bytes - a.bytes)
    : [];
  const totalBundleBytes = assetSizes.reduce((s, f) => s + f.bytes, 0);

  // 2. Concurrent mixed v1 + v2 API load test (40 requests)
  const endpoints = [
    '/api/v1/health',
    '/api/v1/districts',
    '/api/v1/ml/pipeline',
    '/api/v2/health',
    '/api/v2/provenance',
    '/api/v2/overview',
    '/api/v2/districts',
    '/api/v2/districts/visakhapatnam',
    '/api/v2/investment/matrix',
    '/api/v2/livestock',
    '/api/v2/fiscal',
    '/api/v2/gis',
    '/api/v2/gis/geojson/26-districts',
    '/api/v2/scenarios/presets',
  ];

  const loadJobs = Array.from({ length: 42 }, (_, idx) => {
    const ep = endpoints[idx % endpoints.length];
    const t0 = performance.now();
    return fetch(`${baseUrl}${ep}`).then(async (resp) => {
      await resp.text();
      return { ep, status: resp.status, ms: performance.now() - t0 };
    });
  });

  const loadResults = await Promise.all(loadJobs);
  const all200 = loadResults.every((r) => r.status === 200);
  const latencies = loadResults.map((r) => r.ms);
  const gisLatencies = loadResults.filter((r) => r.ep.includes('/gis')).map((r) => r.ms);
  const districtLatencies = loadResults
    .filter((r) => r.ep.includes('/districts'))
    .map((r) => r.ms);

  // 3. Real 4-Viewport Playwright Chromium Browser QA
  process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/pw-browsers';
  const pwPath = '/tmp/ch8-playwright/node_modules/playwright-core/index.mjs';
  const { chromium } = await import(pwPath);

  const browser = await chromium.launch({ headless: true });
  const viewportResults: Array<{
    name: string;
    width: number;
    height: number;
    overflowPx: number;
    consoleErrors: number;
    pageErrors: number;
    failedRequests: number;
    moduleTested: string;
  }> = [];

  const viewports = [
    { name: 'desktop_1440', width: 1440, height: 900, module: 'executive', shot: '01_unified_desktop_1440_executive.png' },
    { name: 'desktop_1280', width: 1280, height: 800, module: 'v2-district-intel', shot: '02_unified_desktop_1280_official_district.png' },
    { name: 'tablet_768', width: 768, height: 1024, module: 'v2-investment-priority', shot: '03_unified_tablet_768_investment.png' },
    { name: 'mobile_390', width: 390, height: 844, module: 'v2-advanced-scenarios', shot: '04_unified_mobile_390_scenarios.png' },
  ];

  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedRequests: string[] = [];

    page.on('console', (msg: { type: () => string; text: () => string }) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore expected Firebase offline/auth network noise in hermetic sandbox if any
        if (!text.includes('googleapis.com') && !text.includes('firebase')) {
          consoleErrors.push(text);
        }
      }
    });
    page.on('pageerror', (err: Error) => pageErrors.push(err.message));
    page.on('requestfailed', (req: { url: () => string }) => {
      if (req.url().startsWith(baseUrl)) {
        failedRequests.push(req.url());
      }
    });

    await page.goto(`${baseUrl}/?module=${vp.module}&district=visakhapatnam`, {
      waitUntil: 'domcontentloaded',
      timeout: 20000,
    });
    await page.waitForSelector('main', { timeout: 15000 });
    await page.waitForTimeout(1000);

    const overflowPx = await page.evaluate(() => {
      return Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
    });

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, vp.shot),
      fullPage: false,
    });

    viewportResults.push({
      name: vp.name,
      width: vp.width,
      height: vp.height,
      overflowPx,
      consoleErrors: consoleErrors.length,
      pageErrors: pageErrors.length,
      failedRequests: failedRequests.length,
      moduleTested: vp.module,
    });
    await context.close();
  }

  // Also test switching through key original + v2 workspaces on desktop 1440x900
  const navCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const navPage = await navCtx.newPage();
  const navErrors: string[] = [];
  navPage.on('pageerror', (e: Error) => navErrors.push(e.message));

  const modulesToSmoke = [
    'executive',
    'compare',
    'gis',
    'livestock',
    'digital-twin',
    'investment',
    'v2-district-intel',
    'v2-investment-priority',
    'v2-historical-harmonization',
    'v2-advanced-scenarios',
    'v2-fiscal-sector',
    'v2-agentic-ai',
    'v2-vision-2047',
  ];

  const moduleRenderChecks: Array<{ module: string; ok: boolean; overflowPx: number }> = [];
  for (const mod of modulesToSmoke) {
    await navPage.goto(`${baseUrl}/?module=${mod}&district=visakhapatnam`, {
      waitUntil: 'domcontentloaded',
      timeout: 20000,
    });
    await navPage.waitForSelector('main', { timeout: 15000 });
    await navPage.waitForTimeout(700);
    const check = await navPage.evaluate(() => ({
      textLen: (document.body.innerText || '').trim().length,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    }));
    moduleRenderChecks.push({
      module: mod,
      ok: check.textLen > 120,
      overflowPx: check.overflowPx,
    });
    if (mod === 'v2-agentic-ai') {
      await navPage.screenshot({
        path: path.join(SCREENSHOTS_DIR, '05_unified_desktop_1440_agentic_ai.png'),
        fullPage: false,
      });
    }
    if (mod === 'v2-fiscal-sector') {
      await navPage.screenshot({
        path: path.join(SCREENSHOTS_DIR, '06_unified_desktop_1440_fiscal_sector.png'),
        fullPage: false,
      });
    }
  }
  await navCtx.close();
  await browser.close();

  const mem = process.memoryUsage();
  const shutStart = performance.now();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  const shutdownMs = Number((performance.now() - shutStart).toFixed(1));

  const report = {
    bootMs,
    shutdownMs,
    memoryRssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
    memoryHeapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
    bundleTotalKb: Number((totalBundleBytes / 1024).toFixed(1)),
    topChunksKb: assetSizes.slice(0, 8).map((a) => ({
      name: a.name,
      kb: Number((a.bytes / 1024).toFixed(1)),
    })),
    concurrentLoad: {
      totalRequests: loadResults.length,
      all200,
      p50Ms: percentile(latencies, 50),
      p95Ms: percentile(latencies, 95),
      maxMs: percentile(latencies, 100),
      gisP95Ms: percentile(gisLatencies, 95),
      districtP95Ms: percentile(districtLatencies, 95),
    },
    viewportResults,
    moduleRenderChecks,
    navPageErrors: navErrors,
  };

  fs.writeFileSync(
    path.resolve(WORKSPACE_ROOT, 'ch9/ch9_qa_benchmark_report.json'),
    JSON.stringify(report, null, 2),
    'utf8'
  );
  console.log(JSON.stringify(report, null, 2));

  const anyOverflow =
    viewportResults.some((v) => v.overflowPx > 0) ||
    moduleRenderChecks.some((m) => m.overflowPx > 0 || !m.ok) ||
    navErrors.length > 0;

  if (!all200 || anyOverflow) {
    process.exitCode = 1;
  }
}

runPerformanceAndBrowserQa().catch((err) => {
  console.error('Unified QA benchmark failed:', err);
  process.exit(1);
});
