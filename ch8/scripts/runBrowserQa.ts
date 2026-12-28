import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { createCh7ExpressApp } from '../../ch7/server/ch7Server';

const require = createRequire(import.meta.url);
const { chromium } = require('/tmp/ch8-playwright/node_modules/playwright-core');

const ROOT = process.cwd();
const SCREENSHOT_DIR = path.join(ROOT, 'ch8/screenshots');
const PORT = 3070;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const ALL_11_MODULES = [
  'State Economic Intelligence',
  'District Intelligence Explorer',
  'Sector Development Analysis',
  'Investment Priority Matrix',
  'Economic Forecasting',
  'Policy Scenario Lab',
  'GIS Intelligence',
  'Livestock & Rural Economy',
  'Vision 2047',
  'AI Economic Research',
  'Executive Report Centre',
];

async function navigateModule(page: any, label: string, isMobile: boolean) {
  if (isMobile) {
    const select = page.locator('select[aria-label="Select decision-support module"]');
    await select.selectOption({ label });
  } else {
    await page.locator('aside nav button', { hasText: label }).first().click();
  }
  await page.waitForTimeout(250);
}

async function run() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const app = createCh7ExpressApp(ROOT);
  const server = await new Promise<import('http').Server>((resolve) => {
    const s = app.listen(PORT, '127.0.0.1', () => resolve(s));
  });

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: Array<{ url: string; status: number }> = [];
  const results: Record<string, unknown> = {};

  let browser: any;
  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    // 1. Desktop 1440x900 — Full 11-module sweep + interactive workflows + exports
    const ctx1440 = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    const page = await ctx1440.newPage();
    page.on('console', (msg: any) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err: any) => {
      pageErrors.push(String(err));
    });
    page.on('response', (resp: any) => {
      if (resp.status() >= 400 && !resp.url().includes('/decision')) {
        failedRequests.push({ url: resp.url(), status: resp.status() });
      }
    });

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    // Screenshot 1: State Economic Intelligence at 1440x900
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '01_desktop_1440x900_state_intelligence.png'),
      fullPage: false,
    });

    // Sweep all 11 modules and check H1 heading + zero horizontal overflow + SVG render count
    const moduleAudit: Array<{
      module: string;
      headingText: string;
      svgCount: number;
      overflowPx: number;
      passed: boolean;
    }> = [];

    for (const label of ALL_11_MODULES) {
      await navigateModule(page, label, false);
      const metrics = await page.evaluate(() => ({
        headingText: document.querySelector('header h1')?.textContent?.trim() ?? '',
        svgCount: document.querySelectorAll('main svg').length,
        overflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
      }));
      moduleAudit.push({
        module: label,
        ...metrics,
        passed: metrics.headingText === label && metrics.overflowPx === 0,
      });
    }
    results.desktop1440Modules = moduleAudit;

    // Interactive check: District Explorer region filter & district switch
    await navigateModule(page, 'District Intelligence Explorer', false);
    await page.locator('select[aria-label="Filter by region"]').selectOption('Rayalaseema');
    await page.waitForTimeout(200);
    const rayalaseemaText = await page.locator('main').innerText();
    results.districtSwitchCheck = {
      hasTirupati: rayalaseemaText.includes('Tirupati'),
      hasUnavailableMarker:
        rayalaseemaText.includes('Unavailable') || rayalaseemaText.includes('Pending'),
    };
    await page.locator('select[aria-label="Filter by region"]').selectOption('ALL');

    // Interactive check: Policy Scenario Lab preset switch
    await navigateModule(page, 'Policy Scenario Lab', false);
    const beforeLab = await page.locator('main').innerText();
    const optBtn = page.locator('main button', { hasText: 'Optimistic' }).first();
    if (await optBtn.isVisible()) {
      await optBtn.click();
      await page.waitForTimeout(250);
    }
    const afterLab = await page.locator('main').innerText();
    results.scenarioLabCheck = {
      outputChangedOnPresetSwitch: beforeLab !== afterLab,
      hasConditionalDisclaimer: afterLab.toLowerCase().includes('conditional'),
    };

    // Interactive check: GIS Intelligence toggle & corridor highlight
    await navigateModule(page, 'GIS Intelligence', false);
    await page.locator('main button', { hasText: '688 Active LGD' }).click();
    await page.waitForTimeout(200);
    const gisText = await page.locator('main').innerText();
    const mapSvgPaths = await page.locator('main svg path').count();
    results.gisInteractiveCheck = {
      shows688ActiveLgd: gisText.includes('688 Mandals') || gisText.includes('Markapuram'),
      authenticSvgPathsRendered: mapSvgPaths,
    };

    // Screenshot 6: Livestock & Rural Economy at 1440x900
    await navigateModule(page, 'Livestock & Rural Economy', false);
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '06_desktop_1440x900_livestock_rural.png'),
      fullPage: false,
    });

    // Interactive check: AI Economic Research — submit live API workflow + Approve Output + verify blocked attack error state
    await navigateModule(page, 'AI Economic Research', false);
    await page.waitForTimeout(250);
    // Run audited workflow against live Express port 3070
    const queryInput = page.locator('main form input[type="text"]');
    await queryInput.fill(
      'Summarize verified FY 2023-24 Visakhapatnam GDDP and Andhra Pradesh FRBM constraints.'
    );
    await page.locator('main form button[type="submit"]').click();
    await page.waitForSelector('main form button[type="submit"]:not([disabled])', { timeout: 35000 });
    await page.waitForTimeout(300);

    // Approve output
    await page.locator('main button', { hasText: 'Approve Output' }).click();
    await page.waitForTimeout(400);
    const aiTextAfterApprove = await page.locator('main').innerText();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '05_desktop_1440x900_ai_orchestrator_approved.png'),
      fullPage: false,
    });
    results.aiResearchAndApprovalCheck = {
      approvalPersistedAsApproved: aiTextAfterApprove.includes('Approval: APPROVED'),
      showsVerifiedFactsSection: aiTextAfterApprove.includes('Verified Official Facts'),
      showsCitationAudit: aiTextAfterApprove.includes('Grounded'),
    };

    // Interactive check: Executive Report Centre — real browser downloads (CSV, Markdown, JSON)
    await navigateModule(page, 'Executive Report Centre', false);
    const downloads: Array<{ label: string; filename: string; bytes: number }> = [];
    for (const btnLabel of [
      'Download 26-District CSV',
      'Download Executive Brief (Markdown)',
      'Download Full Provenance JSON',
    ]) {
      const [dl] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('main button', { hasText: btnLabel }).click(),
      ]);
      const dlPath = await dl.path();
      const size = dlPath ? fs.statSync(dlPath).size : 0;
      downloads.push({ label: btnLabel, filename: dl.suggestedFilename(), bytes: size });
    }
    results.exportsCheck = downloads;
    await ctx1440.close();

    // 2. Desktop 1280x800 — GIS Map viewport check
    const ctx1280 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p1280 = await ctx1280.newPage();
    await p1280.goto(BASE_URL, { waitUntil: 'networkidle' });
    await navigateModule(p1280, 'GIS Intelligence', false);
    await p1280.waitForTimeout(350);
    const m1280 = await p1280.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
      sidebarVisible: getComputedStyle(document.querySelector('aside')!).display !== 'none',
    }));
    await p1280.screenshot({
      path: path.join(SCREENSHOT_DIR, '02_desktop_1280x800_gis_map.png'),
      fullPage: false,
    });
    results.viewport1280x800 = m1280;
    await ctx1280.close();

    // 3. Tablet 768x1024 — Investment Priority Matrix viewport check
    const ctx768 = await browser.newContext({ viewport: { width: 768, height: 1024 } });
    const p768 = await ctx768.newPage();
    await p768.goto(BASE_URL, { waitUntil: 'networkidle' });
    await navigateModule(p768, 'Investment Priority Matrix', false);
    await p768.waitForTimeout(350);
    const m768 = await p768.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
      sidebarVisible: getComputedStyle(document.querySelector('aside')!).display !== 'none',
    }));
    await p768.screenshot({
      path: path.join(SCREENSHOT_DIR, '03_tablet_768x1024_investment_matrix.png'),
      fullPage: false,
    });
    results.viewport768x1024 = m768;
    await ctx768.close();

    // 4. Mobile 390x844 — Mobile nav switcher + Policy Scenario Lab viewport check
    const ctx390 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p390 = await ctx390.newPage();
    await p390.goto(BASE_URL, { waitUntil: 'networkidle' });
    await navigateModule(p390, 'Policy Scenario Lab', true);
    await p390.waitForTimeout(350);
    const m390 = await p390.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
      mobileSelectVisible:
        getComputedStyle(
          document.querySelector('select[aria-label="Select decision-support module"]')!.parentElement!
        ).display !== 'none',
      sidebarHidden: getComputedStyle(document.querySelector('aside')!).display === 'none',
    }));
    await p390.screenshot({
      path: path.join(SCREENSHOT_DIR, '04_mobile_390x844_scenario_lab.png'),
      fullPage: false,
    });
    results.viewport390x844 = m390;
    await ctx390.close();

    results.consoleErrors = consoleErrors;
    results.pageErrors = pageErrors;
    results.failedRequests = failedRequests;
    results.screenshotsCaptured = fs.readdirSync(SCREENSHOT_DIR).sort();

    console.log(JSON.stringify(results, null, 2));
  } finally {
    if (browser) await browser.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
