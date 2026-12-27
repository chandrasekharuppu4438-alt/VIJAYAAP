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

test.describe('VIJAYAAP Browser Smoke & 12-Workspace Navigation', () => {
  test('loads application, renders auth entry, navigates all 12 workspaces, and checks responsive layout', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('body')).toContainText('Executive Power BI', { timeout: 20_000 });

    // Verify auth sign-in control is rendered in unauthenticated state
    await expect(page.getByRole('button', { name: /Sign In|Google/i }).first()).toBeVisible();

    // Navigate all 12 workspaces and verify each renders without crashing
    for (const label of WORKSPACE_LABELS) {
      const navBtn = page.getByRole('button', { name: label }).first();
      await expect(navBtn).toBeVisible({ timeout: 10_000 });
      await navBtn.click();
      await page.waitForTimeout(350);

      // Verify main content area has non-trivial rendered text
      const bodyText = await page.locator('main').innerText();
      expect(bodyText.trim().length).toBeGreaterThan(40);

      if (label === 'GIS & Spatial Map') {
        await expect(page.locator('.leaflet-container').first()).toBeVisible({ timeout: 15_000 });
      }
      if (label === 'Executive Power BI') {
        await expect(page.locator('main svg.recharts-surface').first()).toBeVisible({ timeout: 10_000 });
      }
      if (label === 'BI, Exports & Batch') {
        await expect(page.getByRole('button', { name: /Export|CSV|HTML|Batch/i }).first()).toBeVisible({
          timeout: 10_000,
        });
      }
    }

    // Check responsive mobile layout
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await expect(page.locator('body')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
