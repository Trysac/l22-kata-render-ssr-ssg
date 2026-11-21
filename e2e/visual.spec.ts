/**
 * Visual regression across variants (L22 §3, §7): one baseline per page, taken from the first
 * project (ssg); every other variant must match it within 1 % of the pixels. The share URL is the
 * only intended difference (it names the variant) and is masked.
 *
 *   pnpm exec playwright test e2e/visual.spec.ts --project=ssg --update-snapshots
 */
import { expect, test } from '@playwright/test';

const PAGES = [
  ['home', ''],
  ['jam', 'jams/winter-echoes-2027/'],
  ['entry', 'jams/winter-echoes-2027/entries/23/'],
  ['board', 'jams/winter-echoes-2027/leaderboard/'],
  ['search', 'search/?q=otter&ai=not-used'],
  ['not-found', 'jams/no-such-jam-here/'],
] as const;

test.describe('visual @visual', () => {
  test.use({ viewport: { width: 1280, height: 900 } });
  for (const [name, path] of PAGES)
    test(`${name} looks the same in every variant`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
      if (name === 'search') await expect(page.getByRole('status')).toHaveText(/found/);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('main')).toHaveScreenshot(`${name}.png`, {
        animations: 'disabled',
        mask: [page.locator('.g-share'), page.locator('.g-like')],
      });
    });
});
