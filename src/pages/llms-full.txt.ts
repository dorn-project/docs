import type { APIRoute } from 'astro';
import { getSource } from '../lib/source';

export const GET: APIRoute = async ({ site }) => {
  const source = await getSource();
  const document = source.getPages().map(({ url, data }) =>
    `Source: ${new URL(`${url}/`, site)}\n\n${data.content.trim()}`,
  ).join('\n\n---\n\n');
  return new Response(`${document}\n`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
