/**
 * Web vitals per variant (L22 §9, §11): Lighthouse 13 with its mobile profile (simulated slow 4G
 * and 4× CPU) on the six benchmark URLs of every variant, LH_RUNS runs each (default 3; the sheet's
 * 5 on a dedicated runner), the median of each metric kept per URL; the per-variant summary is
 * the median of the six per-URL medians. INP (Lighthouse navigations
 * have none) is measured separately with Playwright, 4× CPU and web-vitals: typing in the search
 * box, the one interaction every variant has.
 *
 * Gate (sheet §7): performance ≥ 90 on SSG and islands; the other variants are recorded, not gated,
 * because that difference is what the kata compares.
 *
 *   node bench/lighthouse.ts   → evidence/lighthouse.json
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';
import { BENCH_PATHS } from '../packages/routes/src/index.ts';
import {
  median,
  runner,
  startStack,
  VARIANT_URLS,
  VARIANTS,
  writeEvidence,
  type V,
} from './common.ts';

const RUNS = Number(process.env.LH_RUNS ?? 3);
const DEBUG_PORT = 22290;
const GATED: V[] = ['ssg', 'islands'];

async function once(url: string) {
  const browser = await chromium.launch({
    args: [`--remote-debugging-port=${String(DEBUG_PORT)}`],
  });
  try {
    const r = await lighthouse(url, { port: DEBUG_PORT, output: 'json', logLevel: 'error' });
    if (!r) throw new Error(`no result for ${url}`);
    if (r.lhr.runtimeError) throw new Error(`${url}: ${r.lhr.runtimeError.code}`);
    const a = r.lhr.audits;
    const score = (k: string) => Math.round((r.lhr.categories[k]?.score ?? 0) * 100);
    const items =
      (
        a['network-requests']?.details as
          { items?: { resourceType?: string; transferSize?: number }[] } | undefined
      )?.items ?? [];
    const bytes = (t: string) =>
      items.filter((i) => i.resourceType === t).reduce((n, i) => n + (i.transferSize ?? 0), 0);
    return {
      performance: score('performance'),
      accessibility: score('accessibility'),
      bestPractices: score('best-practices'),
      seo: score('seo'),
      lcpMs: Math.round(a['largest-contentful-paint']?.numericValue ?? 0),
      fcpMs: Math.round(a['first-contentful-paint']?.numericValue ?? 0),
      tbtMs: Math.round(a['total-blocking-time']?.numericValue ?? 0),
      cls: Math.round((a['cumulative-layout-shift']?.numericValue ?? 0) * 1000) / 1000,
      ttfbMs: Math.round(a['server-response-time']?.numericValue ?? 0),
      htmlKiB: Math.round((bytes('Document') / 1024) * 10) / 10,
      jsKiB: Math.round((bytes('Script') / 1024) * 10) / 10,
      // Data the page fetches after load (CSR's API calls, the static search index).
      fetchKiB: Math.round(((bytes('Fetch') + bytes('XHR')) / 1024) * 10) / 10,
      totalKiB: Math.round(((a['total-byte-weight']?.numericValue ?? 0) / 1024) * 10) / 10,
    };
  } finally {
    await browser.close();
  }
}

const WEB_VITALS = readFileSync('node_modules/web-vitals/dist/web-vitals.iife.js', 'utf8');
const PROBE = `${WEB_VITALS}
window.__inp = 0;
webVitals.onINP((m) => { window.__inp = m.value; }, { reportAllChanges: true });
new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) window.__inp = Math.max(window.__inp, e.duration); }).observe({ type: 'event', durationThreshold: 16, buffered: true });`;

async function inp(base: string): Promise<number> {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({
      viewport: { width: 412, height: 823 },
      isMobile: true,
      hasTouch: true,
    });
    await ctx.addInitScript(PROBE);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(`${base}/search/`);
    const box = page.getByLabel('Words');
    await box.waitFor({ timeout: 30_000 });
    await page.waitForTimeout(1500);
    await box.click();
    await page.keyboard.type('otter', { delay: 120 });
    await page.waitForTimeout(800);
    return Math.round(await page.evaluate(() => (window as unknown as { __inp: number }).__inp));
  } finally {
    await browser.close();
  }
}

const stack = await startStack();
const results: Record<string, unknown> = {};
const summary: Record<string, Record<string, number>> = {};
const problems: string[] = [];
try {
  for (const v of VARIANTS) {
    const base = VARIANT_URLS[v];
    const perUrl: Record<string, Awaited<ReturnType<typeof once>>> = {};
    for (const p of BENCH_PATHS) {
      const runs: Awaited<ReturnType<typeof once>>[] = [];
      for (let i = 0; i < RUNS; i++) runs.push(await once(`${base}${p}`));
      // The median of every metric on its own (architecture review AR-6), not the run with the
      // median performance score.
      const first = runs[0];
      if (!first) continue;
      const m = Object.fromEntries(
        Object.keys(first).map((k) => [k, median(runs.map((r) => r[k as keyof typeof first]))]),
      ) as typeof first;
      perUrl[p] = m;
      if (GATED.includes(v) && m.performance < 90)
        problems.push(`${v} ${p}: performance ${String(m.performance)} < 90`);
      console.log(
        `${v} ${p}: ${String(m.performance)} · LCP ${String(m.lcpMs)} · TBT ${String(m.tbtMs)} · CLS ${String(m.cls)} · TTFB ${String(m.ttfbMs)} · JS ${String(m.jsKiB)} KiB`,
      );
    }
    const inps: number[] = [];
    for (let i = 0; i < RUNS; i++) inps.push(await inp(base));
    const rows = Object.values(perUrl);
    const med = (k: keyof (typeof rows)[number]) => median(rows.map((r) => r[k]));
    summary[v] = {
      performance: med('performance'),
      lcpMs: med('lcpMs'),
      tbtMs: med('tbtMs'),
      cls: med('cls'),
      ttfbMs: med('ttfbMs'),
      htmlKiB: med('htmlKiB'),
      jsKiB: med('jsKiB'),
      fetchKiB: med('fetchKiB'),
      totalKiB: med('totalKiB'),
      inpMs: median(inps),
    };
    results[v] = { urls: perUrl, inpRunsMs: inps };
  }
} finally {
  stack.stop();
}

writeEvidence('lighthouse', {
  schema: 'l22-lighthouse.v1',
  measuredAt: new Date().toISOString(),
  profile:
    'Lighthouse 13 mobile (simulated slow 4G, 4x CPU); INP: Playwright 4x CPU, typing in search',
  runs: RUNS,
  runner: runner(),
  summary,
  results,
});
for (const [v, s] of Object.entries(summary)) console.log(`summary ${v}: ${JSON.stringify(s)}`);
if (problems.length) {
  console.error(`lighthouse: gate failed\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
