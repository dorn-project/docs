import { defineConfig } from 'astro/config';
import press from '@fumapress/astro';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://dorn-project.github.io',
  base: '/docs',
  publicDir: './.dorn/public',
  integrations: [
    press({
      components: './src/components/mdx.tsx',
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
