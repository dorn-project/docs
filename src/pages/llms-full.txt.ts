import { join } from 'node:path';
import type { APIRoute } from 'astro';
import { remark } from 'remark';
import remarkGfm from 'remark-gfm';
import { getSource, repoLinks, upstream } from '../lib/source';

export const GET: APIRoute = async ({ site }) => {
  const source = await getSource();
  const document = await Promise.all(source.getPages().map(async ({ url, path, data }) => {
    const publishedPage = new URL(`${url}/`, site);
    const markdown = await remark().use(remarkGfm).use(repoLinks, publishedPage)
      .process({ path: join(upstream, 'docs', path), value: data.content });
    return `Source: ${publishedPage}\n\n${String(markdown).trim()}`;
  }));
  return new Response(`${document.join('\n\n---\n\n')}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
