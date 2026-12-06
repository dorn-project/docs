import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const base = '/docs/';
const production = 'https://dorn-project.github.io';

test('robots.txt points crawlers to the sitemap', async ({ request }) => {
  const response = await request.get(`${base}robots.txt`);
  expect(response.ok()).toBeTruthy();
  const body = await response.text();
  expect(body).toContain('Allow: /docs/');
  expect(body).toContain(`Sitemap: ${production}/docs/sitemap.xml`);
});

test('llms.txt indexes every page as Markdown', async ({ request }) => {
  const response = await request.get(`${base}llms.txt`);
  expect(response.ok()).toBeTruthy();
  const body = await response.text();
  expect(body).toMatch(/^# (?:Docs|Dorn)\b/m);
  expect(body).toContain(`(${production}/docs/index.md)`);
});

test('llms-full.txt links to published docs, charts and upstream benchmark data', async ({ request }) => {
  const response = await request.get(`${base}llms-full.txt`);
  expect(response.ok()).toBeTruthy();
  const body = await response.text();
  expect(body).toContain(`](${production}/docs/`);
  expect(body).toContain(`](${production}/docs/charts/`);
  expect(body).toMatch(/\]\(https:\/\/github\.com\/dorn-project\/dorn\/blob\/[a-f0-9]{64}\//);
});

test('custom 404 page uses sentence case and links to home, quickstart and search', async ({ page }) => {
  await page.goto(`${base}404.html`);
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Docs home' })).toHaveAttribute('href', base);
  await expect(page.getByRole('link', { name: 'Quickstart' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Search docs' })).toBeVisible();
});

test.describe('static output', () => {
  test.use({ javaScriptEnabled: false });

  test('every indexed page and internal link resolves without JavaScript', async ({ page, request }) => {
    const sitemap = await request.get(`${base}sitemap.xml`);
    expect(sitemap.ok()).toBeTruthy();
    const paths = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)]
      .map(([, url]) => new URL(url).pathname);
    for (const path of paths) {
      expect(path.endsWith('/'), path).toBeTruthy();
    }
    expect(paths).toContain(base);
    expect(paths.length).toBeGreaterThan(1);

    const ids = new Map<string, Set<string>>();
    const links = new Set<string>();
    for (const path of paths) {
      expect(path.startsWith(base), path).toBeTruthy();
      expect((await page.goto(path))?.ok(), path).toBeTruthy();
      await expect(page.locator('h1')).toHaveCount(1);

      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', production + path);
      await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
      const ldJson = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) || '{}');
      expect(ldJson['@context']).toBe('https://schema.org');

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
      if (!ids.has(canonicalPath)) {
        expect((await request.get(target)).ok(), target).toBeTruthy();
      }
    }
  });
});

test('search opens a real result from the static FlexSearch index', async ({ page }) => {
  await page.goto(base, { waitUntil: 'networkidle' });
  const index = page.waitForResponse((response) => response.url().endsWith('/docs/api/search.json'));
  const input = page.locator('[role="dialog"] input, input[placeholder*="Search"]').first();
  await expect(async () => {
    if (!(await input.isVisible())) {
      await page.getByRole('button', { name: /Search/i }).first().click();
    }
    await expect(input).toBeVisible({ timeout: 500 });
  }).toPass();
  await input.fill('offline');
  expect((await index).ok()).toBeTruthy();
  const result = page.locator('[role="dialog"] [role="option"], [role="dialog"] button[aria-selected], [role="dialog"] a').filter({ hasText: /offline/i }).first();
  await expect(result).toBeVisible();
  await result.click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('text code blocks preserve blank lines and TOC uses an accessible nav landmark', async ({ page }) => {
  await page.goto(`${base}reference/cli/`);
  const helpPre = page.locator('pre').filter({ hasText: 'Usage: dorn' }).first();
  if (await helpPre.count()) {
    const text = await helpPre.innerText();
    expect(text).toMatch(/package manager\n[ \t]*\nUsage:/);
  }
  const toc = page.locator('nav#nd-toc[aria-label="On this page"]');
  await expect(toc).toHaveCount(1);
  await expect(toc.locator('h3')).toHaveCount(0);
});

for (const width of [375, 768, 1280, 1920] as const) {
  const height = width < 768 ? 812 : 900;
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`${width}px ${colorScheme}`, () => {
      test.use({ colorScheme, viewport: { width, height } });

      test('accessible without horizontal overflow and visible wordmark', async ({ page }) => {
        await page.goto(base);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(results.violations).toEqual([]);

        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();

        if (width >= 1280) {
          const maxParagraphWidth = await page.locator('.prose p').evaluateAll((nodes) =>
            Math.max(0, ...nodes.map((n) => n.getBoundingClientRect().width)),
          );
          expect(maxParagraphWidth).toBeLessThanOrEqual(720);
        }

        await expect(page.locator('img[src*="dorn-wordmark"]')).toHaveCount(0);
        await expect(page.locator('.dorn-wordmark svg title, .dorn-wordmark svg style')).toHaveCount(0);
        const wordmarkFill = await page.locator('.dorn-wordmark svg .ink').first().evaluate(
          (el) => getComputedStyle(el).fill,
        );
        if (colorScheme === 'dark') {
          expect(wordmarkFill).toBe('rgb(240, 243, 246)');
        } else {
          expect(wordmarkFill).toBe('rgb(24, 33, 43)');
        }

        if (process.env.DOCS_SCREENSHOTS) {
          await page.screenshot({
            path: join(process.env.DOCS_SCREENSHOTS, `index-${width}-${colorScheme}.png`),
          });
        }
      });
    });
  }
}
