import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import fumadocs from '@fumadocs/astro';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://dorn-project.github.io',
  base: '/docs',
  publicDir: './.dorn/public',
  integrations: [fumadocs(), sitemap()],
  vite: { plugins: [tailwindcss()] },
});
