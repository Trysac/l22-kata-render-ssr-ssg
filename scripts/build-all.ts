/**
 * Builds the three static variants into dist/ (the Pages site) and the two server variants in their
 * own folders, one at a time (laptop limit), timing each (.cache/build-times.json):
 *
 *   dist/ssg/       Astro, every page HTML           (apps/ssg)
 *   dist/islands/   Astro + React islands            (apps/islands → apps/ssg/src)
 *   dist/csr/       Vite SPA + the L13 core in a service worker under /csr/
 *   dist/index.html landing page, _headers, _redirects (CSR deep links), robots.txt
 *   apps/ssr/build  React Router 8 server build      (run: node scripts/serve-ssr.ts)
 *   apps/isr/.next  Next.js 16 build                 (run: node scripts/serve-isr.ts)
 *
 *   node scripts/build-all.ts [--only ssg,csr] [--if-missing]
 *   GALLERY=data/scale/gallery.json … builds the static variants from the 10,000-entry set
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { delimiter, join } from 'node:path';
import { VARIANTS, type Variant } from '../packages/routes/src/index.ts';
import { startL13 } from './l13-server.ts';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const onlyArg = process.argv.find((a) => a.startsWith('--only'));
const only = onlyArg
  ? (process.argv[process.argv.indexOf(onlyArg) + 1] ?? onlyArg.split('=')[1] ?? '').split(',')
  : ['ssg', 'islands', 'csr', 'ssr', 'isr'];

if (
  process.argv.includes('--if-missing') &&
  ['ssg/index.html', 'islands/index.html', 'csr/index.html', 'index.html'].every((p) =>
    existsSync(join(dist, p)),
  ) &&
  existsSync(join(root, 'apps', 'ssr', 'build', 'server', 'index.js')) &&
  existsSync(join(root, 'apps', 'isr', '.next', 'BUILD_ID'))
) {
  console.log('build-all: complete, skipped');
  process.exit(0);
}

const times: Record<string, number> = {};
function step(name: string, cmd: string, cwd: string, env: Record<string, string> = {}): void {
  const t0 = Date.now();
  const r = spawnSync(cmd, {
    shell: true,
    stdio: ['ignore', 'ignore', 'inherit'],
    cwd,
    // Each app's own binaries first (astro, vite, react-router, next live in the app's .bin).
    env: {
      ...process.env,
      PATH: [join(cwd, 'node_modules', '.bin'), process.env.PATH ?? process.env.Path ?? ''].join(
        delimiter,
      ),
      ...env,
    },
  });
  // Throw, not exit: the caller's finally blocks (stopping L13) must run (code review CR-6).
  if (r.status !== 0) throw new Error(`build-all: ${name} failed`);
  times[name] = Math.round((Date.now() - t0) / 100) / 10;
}

mkdirSync(dist, { recursive: true });
if (only.includes('ssg')) step('ssg', 'astro build', join(root, 'apps', 'ssg'));
if (only.includes('islands'))
  step('islands', 'astro build --config astro.config.ts', join(root, 'apps', 'islands'));
if (only.includes('csr')) {
  step('csr', 'vite build', join(root, 'apps', 'csr'));
  // The same app against L13's HTTP server (same-origin proxy in scripts/serve.ts): the build that
  // tests and measurements use, so CSR, SSR and ISR share one backend.
  step('csr-http', 'vite build', join(root, 'apps', 'csr'), {
    VITE_CSR_API: 'http',
    OUT_DIR: join(root, 'dist-bench', 'csr'),
  });
  // The L13 core: verify the pinned build, then ship it under /csr/ for the public demo.
  const vendor = join(root, 'vendor', 'l13-browser-core');
  const prov = JSON.parse(readFileSync(join(vendor, 'PROVENANCE.json'), 'utf8')) as {
    files: Record<string, string>;
  };
  const sha = (f: string) => createHash('sha256').update(readFileSync(f)).digest('hex');
  for (const [file, want] of Object.entries(prov.files))
    if (sha(join(vendor, file)) !== want) {
      console.error(`build-all: ${file} does not match PROVENANCE.json`);
      process.exit(1);
    }
  const csr = join(dist, 'csr');
  mkdirSync(join(csr, 'core'), { recursive: true });
  copyFileSync(join(vendor, 'l13-sw.js'), join(csr, 'core', 'l13-sw.js'));
  copyFileSync(
    join(root, 'node_modules', 'temporal-polyfill', 'global.js'),
    join(csr, 'core', 'temporal-polyfill.js'),
  );
  // L13's demo seed: the full spec seed takes ~50 s to load in a browser (devlog E006).
  copyFileSync(join(vendor, 'demo-seed.ndjson'), join(csr, 'demo-seed.ndjson'));
  writeFileSync(
    join(csr, 'sw.js'),
    `// KataJam core for the CSR variant: L13's service worker (pinned build), answering /csr/api/v1/*.\nif (typeof Temporal === 'undefined') importScripts('core/temporal-polyfill.js');\nimportScripts('core/l13-sw.js');\n`,
  );
}
if (only.includes('ssr')) step('ssr', 'react-router build', join(root, 'apps', 'ssr'));
if (only.includes('isr')) {
  // ISR prerenders from the API at build time: use KATAJAM_API, or start L13 for the build.
  const api = process.env.KATAJAM_API ?? 'http://127.0.0.1:22201';
  // GALLERY (scale benchmark) builds from a snapshot: no API needed.
  const reachable =
    Boolean(process.env.GALLERY) ||
    (await fetch(`${api}/api/v1/jams?limit=1`).then(
      (r) => r.ok,
      () => false,
    ));
  const l13 = reachable ? null : await startL13(22201);
  try {
    step('isr', 'next build', join(root, 'apps', 'isr'), {
      KATAJAM_API: l13?.url ?? api,
      NEXT_TELEMETRY_DISABLED: '1',
    });
  } finally {
    l13?.stop();
  }
}

// The Pages site around the three static variants.
const statics: Variant[] = ['csr', 'ssg', 'islands'];
writeFileSync(
  join(dist, 'index.html'),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src https://static.cloudflareinsights.com; style-src 'self'; img-src 'self'; connect-src https://cloudflareinsights.com; base-uri 'none'; form-action 'none'">
<title>KataJam gallery in five rendering strategies</title>
<meta name="description" content="The same gallery as CSR, SSG and islands (here) and SSR and ISR (local demo), with the measurements.">
<link rel="stylesheet" href="ssg/_assets/${readdir(join(dist, 'ssg', '_assets')).find((f) => f.endsWith('.css')) ?? ''}">
</head>
<body><main class="g-container g-main">
<h1>One gallery, five rendering strategies</h1>
<ul>
${statics.map((v) => `<li><a href="${v}/">${v}</a>: ${VARIANTS[v].strategy} (${VARIANTS[v].framework})</li>`).join('\n')}
<li>ssr: ${VARIANTS.ssr.strategy}: local demo (<code>node scripts/serve-ssr.ts</code>)</li>
<li>isr: ${VARIANTS.isr.strategy}: local demo (<code>node scripts/serve-isr.ts</code>)</li>
</ul>
</main></body>
</html>
`,
);
writeFileSync(
  join(dist, '_redirects'),
  // CSR deep links: serve the SPA shell for page paths (not for its assets, core or API).
  ['/csr/jams/*', '/csr/search/*', '/csr/method/*']
    .map((from) => `${from} /csr/index.html 200`)
    .join('\n') + '\n',
);
writeFileSync(
  join(dist, '_headers'),
  `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Strict-Transport-Security: max-age=31536000; includeSubDomains\n  Content-Security-Policy: frame-ancestors 'none'\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n/csr/sw.js\n  Cache-Control: no-cache\n/csr/core/*\n  Cache-Control: no-cache\n/csr/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/ssg/_assets/*\n  Cache-Control: public, max-age=31536000, immutable\n/islands/_assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`,
);
writeFileSync(join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n');

function readdir(dir: string): string[] {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

mkdirSync(join(root, '.cache'), { recursive: true });
const timesFile = join(root, '.cache', 'build-times.json');
const previous = existsSync(timesFile)
  ? (JSON.parse(readFileSync(timesFile, 'utf8')) as Record<string, number>)
  : {};
// Only builds of the seed snapshot into the normal outputs are build times; benchmark builds
// (GALLERY, OUT_DIR) record their own timings (reviews CR-2, AR-2).
if (!process.env.GALLERY && !process.env.OUT_DIR)
  writeFileSync(timesFile, JSON.stringify({ ...previous, ...times }, null, 2) + '\n');
console.log(
  `build-all: ${Object.entries(times)
    .map(([k, v]) => `${k} ${String(v)} s`)
    .join(', ')}`,
);
