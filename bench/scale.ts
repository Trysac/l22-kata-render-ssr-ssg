/**
 * Build time at seed size (~110 pages) and at 10,000 entries (L22 §9, §11) for the variants that
 * build pages ahead of time: SSG, islands (Astro) and ISR (Next.js, prerendering every entry).
 * CSR and SSR build a fixed bundle whatever the data size, measured too for reference.
 * The 10,000-entry set is generated (scripts/scale.ts); ISR reads it as a snapshot (GALLERY) for
 * this build only.
 *
 *   node bench/scale.ts   → evidence/scale.json
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { runner, writeEvidence } from './common.ts';

const root = process.cwd();
const countHtml = (dir: string): number =>
  existsSync(dir)
    ? readdirSync(dir).reduce((n, f) => {
        const p = join(dir, f);
        return n + (statSync(p).isDirectory() ? countHtml(p) : f.endsWith('.html') ? 1 : 0);
      }, 0)
    : 0;
const sizeMb = (dir: string): number => {
  let n = 0;
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      const s = statSync(p);
      if (s.isDirectory()) walk(p);
      else n += s.size;
    }
  };
  if (existsSync(dir)) walk(dir);
  return Math.round((n / 1024 / 1024) * 10) / 10;
};

function timed(cmd: string[], env: Record<string, string>): number {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, cmd, { env: { ...process.env, ...env }, stdio: 'ignore' });
  if (r.status !== 0) throw new Error(`${cmd.join(' ')} failed`);
  return Math.round((Date.now() - t0) / 100) / 10;
}

if (!existsSync('data/scale/gallery.json')) timed(['scripts/scale.ts'], {});
const results: Record<string, unknown> = {};
for (const [label, gallery] of [
  ['seed', join(root, 'data', 'gallery.json')],
  ['scale', join(root, 'data', 'scale', 'gallery.json')],
] as const) {
  const row: Record<string, unknown> = {};
  for (const v of ['ssg', 'islands'] as const) {
    const out = join(root, '.cache', `scale-${label}-${v}`);
    const seconds = timed(['scripts/build-all.ts', '--only', v], {
      GALLERY: gallery,
      OUT_DIR: out,
    });
    row[v] = { seconds, pages: countHtml(out), outputMb: sizeMb(out) };
    console.log(`scale ${label} ${v}: ${String(seconds)} s, ${String(countHtml(out))} pages`);
  }
  // ISR from the same snapshot, prerendering every page (Next's build is the shared .next folder).
  const seconds = timed(['scripts/build-all.ts', '--only', 'isr'], {
    GALLERY: gallery,
    KATAJAM_API: 'http://127.0.0.1:9',
  });
  const app = join(root, 'apps', 'isr', '.next', 'server', 'app');
  row.isr = {
    seconds,
    pages: countHtml(app),
    outputMb: sizeMb(join(root, 'apps', 'isr', '.next')),
  };
  console.log(`scale ${label} isr: ${String(seconds)} s, ${String(countHtml(app))} pages`);
  results[label] = row;
}
// The 10,000-entry set carries hostile titles (sheet §8): none may reach the HTML unescaped.
const leaks: string[] = [];
for (const v of ['ssg', 'islands'] as const) {
  const dir = join(root, '.cache', `scale-scale-${v}`, 'jams', 'scale-jam-001');
  for (const f of readdirSync(join(dir, 'entries'))) {
    const html = readFileSync(join(dir, 'entries', f, 'index.html'), 'utf8');
    if (html.includes('<script>alert') || html.includes('onerror=alert')) leaks.push(`${v} ${f}`);
  }
}
// Leave the normal ISR build in place (architecture review AR-4): e2e and eval reuse .next.
const isrNormal = timed(['scripts/build-all.ts', '--only', 'isr'], {});
// Fixed-size bundles, for reference.
results.bundles = {
  isr: { seconds: isrNormal, note: 'prerendered from L13 (API), seed size: the normal build' },
  csr: { seconds: timed(['scripts/build-all.ts', '--only', 'csr'], {}) },
  ssr: { seconds: timed(['scripts/build-all.ts', '--only', 'ssr'], {}) },
};
writeEvidence('scale', {
  schema: 'l22-scale.v1',
  measuredAt: new Date().toISOString(),
  runner: runner(),
  note: 'The seed and scale rows of ISR build from a snapshot (GALLERY), like SSG; bundles.isr is the normal build prerendering from L13 (it includes loading the seed into L13 when it is not running).',
  hostileTitlesUnescaped: leaks,
  results,
});
