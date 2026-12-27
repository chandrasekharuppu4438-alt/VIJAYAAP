import { test, expect } from '@playwright/test';

const WORKSPACE_LABELS = [
  'Executive Power BI',
  'District Comparator',
  'GIS & Spatial Map',
  'Livestock & Crosswalk',
  '2047 Digital Twin',
  'Investment & Monte Carlo',
  'Capital Optimizer',
  'Shock Stress Lab',
  'ML Lab, SHAP & Risk',
  'Policy & AI Research',
  'Policy ROI & Corridors',
  'BI, Exports & Batch',
];

const VIEWPORTS = [
  { name: 'Desktop', width: 1440, height: 900 },
  { name: 'Laptop', width: 1280, height: 800 },
  { name: 'Tablet', width: 768, height: 1024 },
  { name: 'Mobile', width: 390, height: 844 },
];

test.describe('VIJAYAAP Phase 6 Full Browser QA Suite', () => {
  test('1. navigates all 12 workspaces cleanly with charts, Leaflet map, and zero page errors', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText('Executive Power BI', { timeout: 20_000 });
    await expect(page.getByRole('button', { name: /Sign In|Google/i }).first()).toBeVisible();

    for (const label of WORKSPACE_LABELS) {
      const navBtn = page.getByRole('button', { name: label }).first();
      await expect(navBtn).toBeVisible({ timeout: 10_000 });
      await navBtn.click();
      await page.waitForTimeout(250);

      const bodyText = await page.locator('main').innerText();
      expect(bodyText.trim().length).toBeGreaterThan(40);

      if (label === 'Executive Power BI') {
        await expect(page.locator('main svg.recharts-surface').first()).toBeVisible({ timeout: 10_000 });
      }
      if (label === 'GIS & Spatial Map') {
        await expect(page.locator('.leaflet-container').first()).toBeVisible({ timeout: 15_000 });
      }
      if (label === 'BI, Exports & Batch') {
        await expect(page.getByRole('button', { name: /Export|CSV|HTML|Batch/i }).first()).toBeVisible({
          timeout: 10_000,
        });
      }
    }

    expect(pageErrors).toEqual([]);
  });

  test('2. executes interactive Phase 6 workflows across Command Center, 6C-6I Explorer, Forecast, Policy Sim, and Grounded Research', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Executive Power BI -> Command Center & Scorecard Refresh
    await expect(
      page.getByText('Phase 6 — Economic Intelligence Command Center & Enterprise Scorecard')
    ).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Refresh' }).first().click();

    // District Comparator -> 6C-6I Domain Explorer & district switch
    await page.getByRole('button', { name: 'District Comparator' }).first().click();
    const explorerSelect = page.getByLabel('Phase 6 domain explorer district');
    await expect(explorerSelect).toBeVisible({ timeout: 15_000 });
    await explorerSelect.selectOption('guntur');
    await expect(page.getByText('6E · Fiscal & Government Budget Intelligence')).toBeVisible({
      timeout: 10_000,
    });

    // ML Lab -> Rolling-Origin Forecast Panel
    await page.getByRole('button', { name: 'ML Lab, SHAP & Risk' }).first().click();
    await expect(
      page.getByText('Phase 6 — Rolling-Origin Holdout Forecast & Empirical Interval Coverage')
    ).toBeVisible({ timeout: 15_000 });

    // 2047 Digital Twin -> Policy Simulation Lab
    await page.getByRole('button', { name: '2047 Digital Twin' }).first().click();
    const simBtn = page.getByRole('button', { name: 'Run Simulation' });
    await expect(simBtn).toBeVisible({ timeout: 15_000 });
    await simBtn.click();
    await expect(page.getByText(/SCN-P6-/).first()).toBeVisible({ timeout: 10_000 });

    // Policy & AI Research -> Grounded Research + no_evidence state
    await page.getByRole('button', { name: 'Policy & AI Research' }).first().click();
    const queryBtn = page.getByRole('button', { name: 'Query Grounded Evidence' });
    await expect(queryBtn).toBeVisible({ timeout: 15_000 });
    await queryBtn.click();
    await expect(page.getByText(/Retrieved Governed Facts/).first()).toBeVisible({ timeout: 10_000 });

    await page.getByLabel('Phase 6 research query').fill('quantum teleportation on mars');
    await queryBtn.click();
    await expect(page.getByText(/Evidence: no_evidence/).first()).toBeVisible({ timeout: 10_000 });

    expect(pageErrors).toEqual([]);
  });

  test('3. verifies responsive layout without horizontal overflow across Desktop, Laptop, Tablet, and Mobile', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText('Executive Power BI', { timeout: 20_000 });

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(200);
      await expect(page.locator('body')).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 24
      );
      expect(hasOverflow, `${vp.name} (${vp.width}x${vp.height}) horizontal overflow`).toBe(false);
    }
  });
});
