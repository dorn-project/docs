import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createPress, recommendedPreset } from '@fumapress/astro/config';
import { lucideIconsPlugin } from 'fumadocs-core/source/plugins/lucide-icons';
import { remark } from 'remark';
import remarkGfm from 'remark-gfm';
import Docs from './src/layouts/Docs.astro';
import { loadDocsSource, repoLinks, upstream, useTutorialAsHome } from './src/lib/source';

const SITE_NAME = 'Dorn documentation';
const wordmarkSvg = readFileSync(resolve('.dorn/public/dorn-wordmark.svg'), 'utf8')
  .replace(/<title>[\s\S]*?<\/title>/g, '')
  .replace(/<style>[\s\S]*?<\/style>/g, '');

function collectTreeUrls(node: { type?: string; url?: string; index?: { url?: string }; children?: unknown[] }, out: Set<string>) {
  if (node.url) out.add(node.url);
  if (node.index?.url) out.add(node.index.url);
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      if (child && typeof child === 'object') {
        collectTreeUrls(child as Parameters<typeof collectTreeUrls>[0], out);
      }
    }
  }
}

export const app = createPress(
  { docs: await loadDocsSource() },
  {
    slugs: (file) => (useTutorialAsHome && file.path === 'getting-started.md' ? [] : undefined),
    loaderPlugins: [lucideIconsPlugin()],
  },
);

export default app.config({
  site: {
    name: SITE_NAME,
  },
  head({ page }) {
    if (!page) {
      return [
        { tag: 'link', attrs: { rel: 'icon', type: 'image/svg+xml', href: this.withBase('/dorn-mark.svg') } },
        { tag: 'link', attrs: { rel: 'icon', type: 'image/png', sizes: '32x32', href: this.withBase('/favicon-32.png') } },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: this.withBase('/favicon-180.png') } },
      ];
    }

    const isIndex = page.slugs.length === 0;
    const canonical = this.absoluteUrl(page.url);
    const ogPath = page.url === '/' ? '/index.webp' : `${page.url}.webp`;
    const image = this.absoluteUrl(ogPath);
    const schema = {
      '@context': 'https://schema.org',
      '@type': isIndex ? 'SoftwareApplication' : 'TechArticle',
      name: isIndex ? 'Dorn' : page.data.title,
      url: canonical,
      description: page.data.description,
      image,
      ...(isIndex
        ? { applicationCategory: 'DeveloperApplication', operatingSystem: 'Linux, macOS, Windows' }
        : { headline: page.data.title, inLanguage: 'en', isPartOf: this.absoluteUrl('/') }),
    };

    return [
      {
        tag: 'script',
        attrs: { type: 'application/ld+json' },
        children: JSON.stringify(schema).replaceAll('<', '\\u003c'),
      },
    ];
  },
  preset: recommendedPreset({
    rss: false,
    sitemap: {
      async getEntry(page) {
        const tree = (await this.getLoader()).getPageTree(page.locale);
        const navUrls = new Set<string>();
        collectTreeUrls(tree as unknown as Parameters<typeof collectTreeUrls>[0], navUrls);
        if (!navUrls.has(page.url)) return undefined;
        return {
          loc: this.absoluteUrl(page.url),
          priority: 0.8,
        };
      },
    },
    robots: {
      rules: [{ userAgent: '*', allow: '/docs/' }],
    },
    llms: {
      autoRedirect: false,
      async getLLMText(page) {
        const publishedPage = new URL(this.absoluteUrl(page.url));
        const markdown = await remark()
          .use(remarkGfm)
          .use(repoLinks, publishedPage)
          .process({ path: join(upstream, 'docs', page.path), value: page.data.content });
        return `Source: ${publishedPage}\n\n${String(markdown).trim()}`;
      },
    },
    ogImage: {
      getImage(page) {
        return {
          node: (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '72px 80px',
                background: '#f5f5f3',
                color: '#18212b',
                borderTop: '6px solid #18212b',
              }}
            >
              <div style={{ fontSize: 24, fontWeight: 600, color: '#4c555e', letterSpacing: '-0.01em' }}>
                {SITE_NAME}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div style={{ fontSize: 60, fontWeight: 600, lineHeight: 1.12, letterSpacing: '-0.03em' }}>
                  {page.data.title}
                </div>
                {page.data.description && (
                  <div style={{ fontSize: 28, lineHeight: 1.45, color: '#4c555e', maxWidth: 960 }}>
                    {page.data.description}
                  </div>
                )}
              </div>
              <div style={{ fontSize: 20, color: '#4c555e' }}>
                dorn-project.github.io/docs
              </div>
            </div>
          ),
          options: { quality: 85 },
        };
      },
    },
  }),
  ui: {
    providerProps: {
      i18n: {
        locale: 'en',
        translations: {
          'Skip to Content(skip link)': 'Skip to content',
          'Collapse Sidebar(sidebar)(aria-label)': 'Collapse sidebar',
          'Open Sidebar(sidebar)(aria-label)': 'Open sidebar',
          'Open Search(search trigger)(aria-label)': 'Open search',
          'Toggle Theme(theme switcher)(aria-label)': 'Toggle theme',
          'Copy Text(code block)(aria-label)': 'Copy text',
          'Copied Text(code block)(aria-label)': 'Copied text',
          'Copy Anchor Link(heading anchor)(aria-label)': 'Copy anchor link',
          'Copied Anchor Link(heading anchor)(aria-label)': 'Copied anchor link',
          'Previous Page': 'Previous page',
          'Next Page': 'Next page',
        },
      },
    },
    layoutProps() {
      return {
        nav: {
          url: '/',
          title: (
            <>
              <span
                className="dorn-wordmark"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: wordmarkSvg }}
              />
              <span className="sr-only">{SITE_NAME}</span>
            </>
          ),
          children: (
            <a
              href="https://dorn-project.github.io/"
              className="dorn-nav-home-link"
              rel="noopener noreferrer"
            >
              Website
            </a>
          ),
        },
        githubUrl: 'https://github.com/dorn-project/dorn',
      };
    },
    renderPage(props) {
      const { renderDefault } = props;
      if (props.type === 'docs') return <Docs {...props} />;
      return renderDefault();
    },
  },
});
