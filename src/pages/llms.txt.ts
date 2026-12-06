import type { APIRoute } from 'astro';
import { getSource } from '../lib/source';
import { base } from '../lib/urls';

export const GET: APIRoute = async ({ site }) => {
  const source = await getSource();
  const pages = source.getPages().map(({ url, data }) =>
    `- [${data.title}](${new URL(`${url}/`, site)}): ${data.description ?? ''}`,
  );
  return new Response([
    '# Dorn documentation',
    '',
    `- [Full documentation as Markdown](${new URL(`${base}llms-full.txt`, site)})`,
    '',
    ...pages,
    '',
  ].join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
