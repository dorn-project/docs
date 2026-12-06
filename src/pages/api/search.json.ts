import type { APIRoute } from 'astro';
import { createFromSource } from 'fumadocs-core/search/server';
import { getSource } from '../../lib/source';

const search = createFromSource(getSource, { language: 'english' });
export const GET: APIRoute = () => search.staticGET();
