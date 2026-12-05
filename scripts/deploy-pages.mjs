#!/usr/bin/env node
// Cloudflare Pages rejects the Workers-only keys in wrangler.jsonc ("assets",
// "observability") and ignores --config, so deploy from a throwaway dir holding a
// Pages-only config that points back at this repo's ./dist.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
// pkg.name is "hello-near"; the Pages project is separate and set here.
const project = process.env.PAGES_PROJECT ?? 'near-starter-kit';
const dist = join(root, 'dist');

if (!existsSync(join(dist, 'index.html'))) {
  console.error(`no build in ${dist} — run the build first`);
  process.exit(1);
}

const dir = mkdtempSync(join(tmpdir(), 'pages-deploy-'));
writeFileSync(
  join(dir, 'wrangler.jsonc'),
  JSON.stringify(
    {
      name: project,
      compatibility_date: '2024-01-01',
      pages_build_output_dir: dist,
    },
    null,
    2,
  ),
);

// A stale npx cache can hold a broken wrangler/cloudflare pair, so prefer the
// repo's own binary, then bunx, then npx.
const local = join(root, 'node_modules', '.bin', 'wrangler');
const wranglerArgs = ['pages', 'deploy', '--project-name', project, '--commit-dirty=true'];
if (process.env.PAGES_BRANCH) wranglerArgs.push('--branch', process.env.PAGES_BRANCH);

const attempts = [
  [local, wranglerArgs],
  ['bunx', ['wrangler', ...wranglerArgs]],
  ['npx', ['wrangler', ...wranglerArgs]],
].filter(([bin]) => (bin === local ? existsSync(bin) : true));

let status = 1;
for (const [bin, args] of attempts) {
  const result = spawnSync(bin, args, {
    cwd: dir,
    stdio: 'inherit',
    env: {
      ...process.env,
      PATH: `${join(root, 'node_modules', '.bin')}${delimiter}${process.env.PATH ?? ''}`,
    },
  });
  if (result.error?.code === 'ENOENT') continue;
  status = result.status ?? 1;
  if (status === 0) break;
}
process.exit(status);
