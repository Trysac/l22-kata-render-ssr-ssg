/**
 * The common flows (L22 §7), the same for the five variants: navigate, open an entry, share link,
 * rankings, search and filters, 404, method page, like. Plus accessibility (axe, WCAG 2.1 AA) and
 * the HTML a crawler gets without JavaScript.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type TestInfo } from '@playwright/test';

const variant = (info: TestInfo) => info.project.name;
const interactive = (info: TestInfo) => variant(info) !== 'ssg';

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
}

test.describe('gallery @flow', () => {
  test('G01 the home page lists the jams and opens one', async ({ page }) => {
    await open(page, '');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Game jams');
    for (const t of ['Winter Echoes Jam 2027', 'Tiny Worlds Jam 2027', 'Handmade Spring Jam 2027'])
      await expect(page.getByRole('link', { name: t })).toBeVisible();
    await page.getByRole('link', { name: 'Winter Echoes Jam 2027' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Winter Echoes Jam 2027');
    await expect(page).toHaveURL(/jams\/winter-echoes-2027\/$/);
  });

  test('G02 a jam page shows its details, entries and a link to the ranking', async ({ page }) => {
    await open(page, 'jams/winter-echoes-2027/');
    await expect(page.getByText('Results', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Entries \(\d+\)$/ })).toBeVisible();
    expect(await page.locator('.g-entries > li').count()).toBeGreaterThan(30);
    await expect(page.getByRole('link', { name: 'Ranking' })).toBeVisible();
  });

  test('G03 an entry opens from the jam page with its details and links', async ({ page }) => {
    await open(page, 'jams/winter-echoes-2027/');
    await page.getByRole('link', { name: 'Silent editor' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Silent editor');
    await expect(page.getByText('by Wild Hares')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Cover of Silent editor' })).toBeVisible();
    await expect(page.getByText('No AI used')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Play the build' })).toHaveAttribute(
      'href',
      /builds\.example\.test/,
    );
  });

  test('G04 an entry shows the link to share, the canonical URL of this variant', async ({
    page,
  }, info) => {
    await open(page, 'jams/winter-echoes-2027/entries/23/');
    await expect(page.locator('.g-share')).toHaveText(
      `https://render.example.com/${variant(info)}/jams/winter-echoes-2027/entries/23/`,
    );
  });

  test('G05 the final ranking lists the winner first', async ({ page }) => {
    await open(page, 'jams/winter-echoes-2027/leaderboard/');
    await expect(page.getByRole('table')).toContainText('Final ranking.');
    const first = page.getByRole('row').nth(1);
    await expect(first).toContainText('Silent editor');
    await expect(first).toContainText('3.23');
  });

  test('G06 a provisional ranking hides the scores', async ({ page }) => {
    await open(page, 'jams/tiny-worlds-2027/leaderboard/');
    await expect(page.getByRole('table')).toContainText('Provisional');
    await expect(page.getByRole('row').nth(1)).toContainText('Hidden');
  });

  test('G07 search by words', async ({ page }) => {
    await open(page, 'search/');
    await page.getByLabel('Words').fill('otter');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByRole('status')).toHaveText(/\d+ entries found\./);
    await expect(page.getByRole('link', { name: 'Turbulent custody' })).toBeVisible();
  });

  test('G08 search filtered by jam', async ({ page }) => {
    await open(page, 'search/?q=otter&jam=tiny-worlds-2027');
    await expect(page.getByRole('status')).toHaveText(/\d+ entries found\./);
    await expect(page.getByRole('link', { name: 'Discrete steeple' })).toBeVisible();
    const items = page.locator('.g-results > li');
    const n = await items.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) await expect(items.nth(i)).toContainText('Tiny Worlds Jam 2027');
  });

  test('G09 search filtered by AI use', async ({ page }) => {
    await open(page, 'search/?ai=used&jam=tiny-worlds-2027');
    await expect(page.getByRole('status')).toHaveText(/\d+ entries found\./);
    const items = page.locator('.g-results > li');
    const n = await items.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) await expect(items.nth(i)).toContainText('AI used');
  });

  test('G10 an unknown page shows not found', async ({ page }, info) => {
    const res = await page.goto('jams/no-such-jam-here/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found', {
      timeout: 20_000,
    });
    // A client-rendered app cannot set the status: its server answers 200 (a CSR cost for SEO).
    if (variant(info) !== 'csr') expect(res?.status()).toBe(404);
  });

  test('G11 the method page names the rendering strategy of this variant', async ({
    page,
  }, info) => {
    await open(page, 'method/');
    await expect(page.getByRole('contentinfo')).toContainText(`Variant ${variant(info)}`);
    await expect(page.getByText('When the HTML is made')).toBeVisible();
  });

  test('G12 the like button keeps its state in this browser', async ({ page }, info) => {
    await open(page, 'jams/winter-echoes-2027/entries/23/');
    const like = page.getByRole('button', { name: /Like/ });
    if (!interactive(info)) {
      await expect(like).toHaveCount(0); // pure SSG ships no interactive code
      return;
    }
    await like.scrollIntoViewIfNeeded();
    await expect(like).toBeEnabled();
    await like.click();
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.getByRole('button', { name: /Liked/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

test.describe('quality', () => {
  for (const path of [
    '',
    'jams/winter-echoes-2027/',
    'jams/winter-echoes-2027/entries/23/',
    'jams/winter-echoes-2027/leaderboard/',
    'search/?q=a',
  ])
    test(`axe: no serious or critical violations on /${path}`, async ({ page }) => {
      await open(page, path);
      if (path.startsWith('search')) await expect(page.getByRole('status')).toHaveText(/found/);
      const r = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${v.id} (${String(v.nodes.length)})`)).toEqual([]);
    });

  test('the HTML is useful without JavaScript (except CSR)', async ({ browser }, info) => {
    const ctx = await browser.newContext({
      javaScriptEnabled: false,
      baseURL: info.project.use.baseURL,
    });
    const page = await ctx.newPage();
    await page.goto('jams/winter-echoes-2027/entries/23/');
    if (variant(info) === 'csr') {
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0);
    } else {
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Silent editor');
      await expect(page).toHaveTitle('Silent editor by Wild Hares — Winter Echoes Jam 2027');
    }
    await ctx.close();
  });
});
