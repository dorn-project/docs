import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { localMd } from '@fumadocs/local-md';
import { pageSchema } from 'fumadocs-core/source/schema';
import { visit } from 'unist-util-visit';
import provenance from '../../.dorn/source.json';
import { base } from './urls';

export const { upstream, blob, commit } = provenance;

const docsDir = join(upstream, 'docs');
export const useTutorialAsHome = !['index.md', 'index.mdx'].some((file) => existsSync(join(docsDir, file)));

export function repoLinks(publishedPage?: URL) {
  return (tree: Parameters<typeof visit>[0], file: { path: string }) => {
    visit(tree, ['link', 'image', 'definition'], (node) => {
      if (!('url' in node) || typeof node.url !== 'string') return;
      if (/^[a-z][a-z\d+.-]*:/i.test(node.url)) return;
      if (!/^[\/#]/.test(node.url)) {
        const { pathname, search, hash } = new URL(node.url, `https://source.invalid/${relative(upstream, file.path)}`);
        if (/^\/docs\/.*\.mdx?$/.test(pathname)) {
          const slug = useTutorialAsHome && pathname === '/docs/getting-started.md'
            ? ''
            : pathname.slice('/docs/'.length).replace(/\.mdx?$/, '').replace(/(^|\/)index$/, '$1');
          const prefix = publishedPage ? base : '/';
          node.url = `${prefix}${slug}${slug && !slug.endsWith('/') ? '/' : ''}${search}${hash}`;
        } else if (pathname.startsWith('/bench/charts/') && pathname.endsWith('.svg')) {
          node.url = `${base}charts/${pathname.slice('/bench/charts/'.length)}${search}${hash}`;
        } else {
          node.url = `${blob}${pathname}${search}${hash}`;
        }
      }
      if (publishedPage) node.url = new URL(node.url, publishedPage).href;
    });
  };
}

/**
 * Strip a leading `# Heading` node from Markdown bodies so `<DocsTitle>`
 * remains the single `<h1>` on every page.
 */
function stripLeadingH1() {
  return (tree: { children?: Array<{ type: string; depth?: number }> }) => {
    if (!Array.isArray(tree.children)) return;
    const first = tree.children[0];
    if (first && first.type === 'heading' && first.depth === 1) {
      tree.children.shift();
    }
  };
}

interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: { class?: string | string[]; className?: string | string[] };
  children?: HastNode[];
}

function hasTextContent(node: HastNode): boolean {
  if (node.type === 'text') return Boolean(node.value);
  return Array.isArray(node.children) && node.children.some(hasTextContent);
}

/**
 * Shiki's plaintext/text path emits `<span class="line"><span></span></span>`
 * for blank lines, which collapses in flex-col `<pre>` blocks. Normalize empty
 * `.line` spans to a single space so blank lines render and copy cleanly.
 */
function preserveCodeBlankLines() {
  return (tree: HastNode) => {
    const walk = (node: HastNode) => {
      if (node.type === 'element' && node.tagName === 'span') {
        const cls = node.properties?.className ?? node.properties?.class;
        const isLine = Array.isArray(cls)
          ? cls.includes('line')
          : typeof cls === 'string' && cls.split(/\s+/).includes('line');
        if (isLine && !hasTextContent(node)) {
          node.children = [{ type: 'text', value: ' ' }];
          return;
        }
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) walk(child);
      }
    };
    walk(tree);
  };
}

const markdownOptions = {
  remarkPlugins: [repoLinks, stripLeadingH1],
  rehypePlugins: [preserveCodeBlankLines],
  rehypeCodeOptions: {
    themes: {
      light: 'github-light-high-contrast',
      dark: 'github-dark-high-contrast',
    },
  },
};

export const docs = localMd({
  dir: docsDir,
  frontmatterSchema: pageSchema.partial({ title: true }),
  mdOptions: markdownOptions,
  mdxOptions: markdownOptions,
});

export async function loadDocsSource() {
  const staticSource = await docs.staticSource();
  return {
    files: staticSource.files.map((file) => {
      if (file.type !== 'page' || file.data.frontmatter.title) return file;
      const title = file.data.content.match(/^# +(.+)$/m)?.[1].trim();
      return title ? { ...file, data: { ...file.data, title } } : file;
    }),
  };
}
