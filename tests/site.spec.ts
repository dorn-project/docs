import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const base = '/docs/';
const production = 'https://dorn-project.github.io';

test('llms.txt groups links under Docs and Optional', async ({ request }) => {
  const response = await request.get(`${base}llms.txt`);
  expect(response.ok()).toBeTruthy();
  const body = await response.text();
  expect(body).toMatch(/^## Docs\n\n- \[/m);
  expect(body).toMatch(/^## Optional\n\n- \[Full documentation as Markdown\]\(https:\/\/dorn-project\.github\.io\/docs\/llms-full\.txt\)$/m);
});

test('llms-full.txt links to published docs, charts and upstream benchmark data', async ({ request }) => {
  const response = await request.get(`${base}llms-full.txt`);
  expect(response.ok()).toBeTruthy();
  const body = await response.text();
  expect(body).toContain('](https://dorn-project.github.io/docs/solver/)');
  expect(body).toContain('](https://dorn-project.github.io/docs/charts/resolution.svg)');
  expect(body).toMatch(/\]\(https:\/\/github\.com\/dorn-project\/dorn\/blob\/[a-f0-9]{64}\/bench\/results\/compare\//);
});

test.describe('static output', () => {
  test.use({ javaScriptEnabled: false });

  test('every indexed page and internal link resolves without JavaScript', async ({ page, request }) => {
    const sitemap = await request.get(`${base}sitemap-0.xml`);
    expect(sitemap.ok()).toBeTruthy();
    const paths = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map(([, url]) => new URL(url).pathname);
    expect(paths).toContain(base);
    expect(paths).toContain(`${base}configuration/`);

    const ids = new Map<string, Set<string>>();
    const links = new Set<string>();
    for (const path of paths) {
      expect(path.startsWith(base), path).toBeTruthy();
      expect((await page.goto(path))?.ok(), path).toBeTruthy();
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', production + path);
      ids.set(path, new Set(await page.locator('[id]').evaluateAll((nodes) => nodes.map((node) => node.id))));
      const targets = await page.locator('a[href], img[src], link[rel~="icon"][href]').evaluateAll(
        (nodes) => nodes.map((node) => new URL(node.getAttribute('href') ?? node.getAttribute('src')!, location.href).href),
      );
      for (const target of targets) {
        const url = new URL(target);
        if (url.origin === new URL(page.url()).origin
            || (url.origin === production && url.pathname.startsWith(base))) {
          links.add(url.pathname + url.search + url.hash);
        }
      }
    }

    for (const target of links) {
      const { pathname, hash } = new URL(target, production);
      const canonicalPath = pathname.endsWith('/') ? pathname : `${pathname}/`;
      expect(canonicalPath.startsWith(base), target).toBeTruthy();
      if (hash && ids.has(canonicalPath)) {
        expect(ids.get(canonicalPath), target).toContain(decodeURIComponent(hash.slice(1)));
      }
      if (!ids.has(pathname)) {
        expect((await request.get(target)).ok(), target).toBeTruthy();
      }
    }
  });
});

test('search opens a real result from the static index', async ({ page }) => {
  await page.goto(base);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const index = page.waitForResponse((response) => response.url().endsWith('/docs/api/search.json'));
  await page.getByRole('button', { name: /^Search/ }).click();
  await page.getByRole('combobox').fill('offline');
  expect((await index).ok()).toBeTruthy();
  const result = page.getByRole('option').filter({ hasText: /offline/i }).first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).not.toHaveURL(/\/docs\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

for (const mobile of [false, true]) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`${mobile ? 'mobile' : 'desktop'} ${colorScheme}`, () => {
      test.use({ colorScheme, viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 950 } });

      test('configuration is accessible without horizontal overflow', async ({ page }) => {
        await page.goto(`${base}configuration/`);
        await expect(page.getByRole('heading', { name: /^Configuration/, level: 1 })).toBeVisible();
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(results.violations).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
        if (process.env.DOCS_SCREENSHOTS) {
          await page.screenshot({ path: join(process.env.DOCS_SCREENSHOTS, `${mobile ? 'mobile' : 'desktop'}-${colorScheme}.png`) });
        }
      });
    });
  }
}
