import { execFileSync } from 'node:child_process';
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const repository = 'https://github.com/dorn-project/dorn';
const cache = resolve('.dorn');
const local = process.env.DORN_PATH;
const upstream = resolve(local || join(cache, 'upstream'));
const publicDir = join(cache, 'public');
const git = (...args) => execFileSync('git', ['-C', upstream, ...args], { encoding: 'utf8' }).trim();

await mkdir(cache, { recursive: true });
if (!local) {
  const ref = process.env.DORN_REF || 'main';
  const source = /^(refs\/|[a-f0-9]{64}$)/.test(ref) ? ref : `refs/heads/${ref}`;
  await mkdir(upstream, { recursive: true });
  git('init', '--quiet', '--object-format=sha256');
  git('config', 'remote.origin.url', `${repository}.git`);
  git('config', 'remote.origin.promisor', 'true');
  git('config', 'remote.origin.partialclonefilter', 'blob:none');
  git('sparse-checkout', 'set', 'docs', 'bench', 'assets', 'examples');
  git('fetch', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', `+${source}:refs/dorn/source`);
  git('checkout', '--quiet', '--detach', 'refs/dorn/source');
}

const commit = git('rev-parse', 'HEAD');
const blob = `${repository}/blob/${commit}`;
const assets = process.env.DORN_LOCAL_ASSETS && local
  ? resolve(process.env.DORN_LOCAL_ASSETS)
  : join(upstream, 'assets');

await rm(publicDir, { force: true, recursive: true });
await mkdir(publicDir);
await cp(join(upstream, 'bench/charts'), join(publicDir, 'charts'), {
  recursive: true,
  filter: (path) => path.endsWith('.svg') || path === join(upstream, 'bench/charts'),
});
for (const name of ['dorn-mark.svg', 'dorn-wordmark.svg']) {
  try {
    await copyFile(join(assets, name), join(publicDir, name));
  } catch (error) {
    throw new Error(`Dorn ${commit} is missing canonical asset ${name}`, { cause: error });
  }
}

const mark = join(publicDir, 'dorn-mark.svg');
await Promise.all([32, 180].map((size) => sharp(mark).resize(size, size).png()
  .toFile(join(publicDir, `favicon-${size}.png`))));
const wordmark = await sharp(await readFile(join(publicDir, 'dorn-wordmark.svg')), { density: 216 })
  .resize({ width: 580 }).png().toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#f4f6f3' } })
  .composite([{ input: wordmark, gravity: 'centre' }]).png().toFile(join(publicDir, 'og.png'));
await writeFile(join(cache, 'source.json'), JSON.stringify({ upstream, commit, blob }));
console.log(`Dorn docs source: ${commit}${local ? ' (local working tree)' : ''}`);
