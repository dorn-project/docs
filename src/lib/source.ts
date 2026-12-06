import { join, relative } from 'node:path';
import { localMd } from '@fumadocs/local-md';
import { dynamicLoader } from 'fumadocs-core/source';
import { visit } from 'unist-util-visit';
import provenance from '../../.dorn/source.json';
import { base } from './urls';

export const { upstream, blob, commit } = provenance;

function repoLinks() {
  return (tree: Parameters<typeof visit>[0], file: { path: string }) => {
    visit(tree, ['link', 'image', 'definition'], (node) => {
      if (!('url' in node) || typeof node.url !== 'string') return;
      if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(node.url)) return;
      const { pathname, search, hash } = new URL(node.url, `https://source.invalid/${relative(upstream, file.path)}`);
      if (/^\/docs\/.*\.mdx?$/.test(pathname)) {
        const slug = pathname.slice('/docs/'.length).replace(/\.mdx?$/, '').replace(/(^|\/)index$/, '$1');
        node.url = `${base}${slug}${slug && !slug.endsWith('/') ? '/' : ''}${search}${hash}`;
      } else if (pathname.startsWith('/bench/charts/') && pathname.endsWith('.svg')) {
        node.url = `${base}charts/${pathname.slice('/bench/charts/'.length)}${hash}`;
      } else {
        node.url = `${blob}${pathname}${search}${hash}`;
      }
    });
  };
}

const docs = localMd({
  dir: join(upstream, 'docs'),
  mdOptions: { remarkPlugins: [repoLinks] },
  mdxOptions: { remarkPlugins: [repoLinks] },
});

const source = dynamicLoader(docs.dynamicSource(), { baseUrl: base });
export const getSource = () => source.get();
