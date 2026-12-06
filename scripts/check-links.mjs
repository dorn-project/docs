import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

const distDir = resolve('dist');
const base = '/docs';

async function walkHtml(dir, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkHtml(full, out);
    } else if (entry.name.endsWith('.html')) {
      out.push(full);
    }
  }
  return out;
}

function targetExists(pathname) {
  const rel = pathname.slice(base.length).replace(/^\/+/, '');
  if (!rel) return existsSync(join(distDir, 'index.html'));
  const cleaned = rel.replace(/\/+$/, '');
  return (
    existsSync(join(distDir, cleaned)) ||
    existsSync(join(distDir, cleaned, 'index.html'))
  );
}

const files = await walkHtml(distDir);
const broken = [];

for (const file of files) {
  const html = await readFile(file, 'utf8');
  const pageRel = `/${relative(distDir, file)}`;
  for (const match of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const href = match[1];
    if (!href.startsWith(`${base}/`) && href !== base) continue;
    const pathname = href.split(/[?#]/, 1)[0];
    if (!targetExists(pathname)) {
      broken.push(`${pageRel} -> ${href}`);
    }
  }
}

if (broken.length > 0) {
  console.error(`Found ${broken.length} broken internal link(s):`);
  for (const item of broken) console.error(`  ${item}`);
  process.exit(1);
}

console.log(`Link check passed across ${files.length} HTML files.`);
