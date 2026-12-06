import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { localMd } from '@fumadocs/local-md';
import { dynamicLoader } from 'fumadocs-core/source';
import { pageSchema } from 'fumadocs-core/source/schema';
import { visit } from 'unist-util-visit';
import provenance from '../../.dorn/source.json';
import { base } from './urls';

export const { upstream, blob, commit } = provenance;

const docsDir = join(upstream, 'docs');
const useTutorialAsHome = !['index.md', 'index.mdx'].some((file) => existsSync(join(docsDir, file)));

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
          node.url = `${base}${slug}${slug && !slug.endsWith('/') ? '/' : ''}${search}${hash}`;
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

const markdownOptions = {
  remarkPlugins: [repoLinks],
  rehypeCodeOptions: { themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' } },
};
const docs = localMd({
  dir: docsDir,
  frontmatterSchema: pageSchema.partial({ title: true }),
  mdOptions: markdownOptions,
  mdxOptions: markdownOptions,
});

const content = docs.dynamicSource();
const source = dynamicLoader({
  ...content,
  async files() {
    return (await content.files()).map((file) => {
      if (file.type !== 'page' || file.data.frontmatter.title) return file;
      const title = file.data.content.match(/^# +(.+)$/m)?.[1].trim();
      return title ? { ...file, data: { ...file.data, title } } : file;
    });
  },
}, {
  baseUrl: base,
  slugs: (file) => useTutorialAsHome && file.path === 'getting-started.md' ? [] : undefined,
});
export const getSource = () => source.get();
