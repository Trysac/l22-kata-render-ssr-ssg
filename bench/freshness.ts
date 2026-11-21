/**
 * Freshness (L22 §3): how long a data change takes to be visible in each variant. A participant
 * renames their entry through the API (L13), then each variant is polled until the new title shows:
 *
 *   csr, ssr   read the API on every view: measured by loading the page (a browser for CSR);
 *   isr        stale-while-revalidate at 60 s: polled once a second (the first request after the
 *              window triggers the regeneration, a later one gets it), and on-demand revalidation;
 *   ssg, islands  only a new build shows it: measured as dump + build (the deploy upload is not
 *              part of it; on Cloudflare Pages it adds the upload time).
 *
 *   node bench/freshness.ts      → evidence/freshness.json
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { API, sleep, startStack, VARIANT_URLS, writeEvidence } from './common.ts';

const SLUG = 'handmade-spring-2027';
const N = 1;
const path = `/jams/${SLUG}/entries/${String(N)}/`;

const stack = await startStack();
const result: Record<string, unknown> = {};
try {
  // ---------------------------------------------------------------- rename an entry via the API
  const j = async <T>(url: string, init?: RequestInit) =>
    (await (await fetch(url, init)).json()) as T;
  const subs = await j<{
    data: {
      teamId: string;
      title: string;
      description: string;
      buildUrl: string;
      sourceUrl: string;
      aiDeclaration: unknown;
    }[];
  }>(`${API}/api/v1/jams/${SLUG}/submissions?limit=100`);
  const sub = subs.data[N - 1];
  if (!sub) throw new Error('no submission to rename');
  const team = await j<{ members: { handle: string }[] }>(`${API}/api/v1/teams/${sub.teamId}`);
  const handle = team.members[0]?.handle ?? '';
  const auth = await j<{ accessToken: string }>(`${API}/api/v1/auth/demo-token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'participant', handle }),
  });
  // Warm every page first, so the measurement starts from cached, old content.
  for (const base of Object.values(VARIANT_URLS)) await fetch(`${base}${path}`).catch(() => null);
  // ISR: a stale page regenerates in the background on that request, reading the API then. Wait
  // until the cache holds a freshly regenerated copy (HIT), so the change lands after it.
  for (let i = 0; i < 30; i++) {
    const r = await fetch(`${VARIANT_URLS.isr}${path}`);
    await r.text();
    if (r.headers.get('x-nextjs-cache') === 'HIT') break;
    await sleep(1000);
  }
  await sleep(1500);
  // The browser starts before the change, so CSR's figure is a page view, not a browser launch.
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const newTitle = `Renamed ${String(Date.now())}`;
  const put = await fetch(`${API}/api/v1/jams/${SLUG}/teams/${sub.teamId}/submission`, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${auth.accessToken}`,
      'idempotency-key': `fresh-${String(Date.now())}`,
    },
    body: JSON.stringify({
      title: newTitle,
      description: sub.description,
      buildUrl: sub.buildUrl,
      sourceUrl: sub.sourceUrl,
      aiDeclaration: sub.aiDeclaration,
    }),
  });
  if (!put.ok) throw new Error(`rename failed: HTTP ${String(put.status)} ${await put.text()}`);
  const t0 = Date.now();
  const since = () => Math.round((Date.now() - t0) / 100) / 10;

  // ---------------------------------------------------------------- SSR: one request
  const ssrHtml = await (await fetch(`${VARIANT_URLS.ssr}${path}`)).text();
  result.ssr = { seconds: ssrHtml.includes(newTitle) ? since() : null, how: 'next request' };

  // ---------------------------------------------------------------- CSR: one page load
  await page.goto(`${VARIANT_URLS.csr}${path}`);
  const csrOk = await page
    .getByRole('heading', { level: 1, name: newTitle })
    .waitFor({ timeout: 20_000 })
    .then(
      () => true,
      () => false,
    );
  result.csr = { seconds: csrOk ? since() : null, how: 'next page view' };
  await browser.close();

  // ---------------------------------------------------------------- ISR: time-based revalidation
  let isrSeconds: number | null = null;
  const isrStart = Date.now();
  while (Date.now() - isrStart < 150_000) {
    const html = await (await fetch(`${VARIANT_URLS.isr}${path}`)).text();
    if (html.includes(newTitle)) {
      isrSeconds = since();
      break;
    }
    await sleep(1000);
  }
  result.isr = {
    seconds: isrSeconds,
    how: 'worst case: the change lands right after a regeneration; revalidate = 60 s, polled every second (stale-while-revalidate)',
  };

  // ---------------------------------------------------------------- ISR: on-demand revalidation
  const second = `Renamed again ${String(Date.now())}`;
  const put2 = await fetch(`${API}/api/v1/jams/${SLUG}/teams/${sub.teamId}/submission`, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${auth.accessToken}`,
      'idempotency-key': `fresh2-${String(Date.now())}`,
    },
    body: JSON.stringify({
      title: second,
      description: sub.description,
      buildUrl: sub.buildUrl,
      sourceUrl: sub.sourceUrl,
      aiDeclaration: sub.aiDeclaration,
    }),
  });
  if (!put2.ok) throw new Error(`second rename failed: HTTP ${String(put2.status)}`);
  const t1 = Date.now();
  const secret = readFileSync('.cache/revalidate-secret', 'utf8');
  const rv = await fetch(`${VARIANT_URLS.isr}/api/revalidate/?path=${encodeURIComponent(path)}`, {
    method: 'POST',
    headers: { 'x-revalidate-secret': secret },
  });
  if (!rv.ok) throw new Error(`revalidation refused: HTTP ${String(rv.status)}`);
  let onDemand: number | null = null;
  while (Date.now() - t1 < 30_000) {
    const html = await (await fetch(`${VARIANT_URLS.isr}${path}`)).text();
    if (html.includes(second)) {
      onDemand = Math.round((Date.now() - t1) / 100) / 10;
      break;
    }
    await sleep(200);
  }
  result['isr-on-demand'] = { seconds: onDemand, how: 'POST /isr/api/revalidate after the change' };

  // ---------------------------------------------------------------- SSG and islands: rebuild
  const t2 = Date.now();
  const env = { ...process.env, KATAJAM_API: API, GALLERY_OUT: '.cache/gallery-fresh.json' };
  const dump = spawnSync(process.execPath, ['scripts/dump-gallery.ts'], { env, stdio: 'ignore' });
  const dumpSeconds = Math.round((Date.now() - t2) / 100) / 10;
  for (const v of ['ssg', 'islands'] as const) {
    const t3 = Date.now();
    const b = spawnSync(process.execPath, ['scripts/build-all.ts', '--only', v], {
      env: {
        ...env,
        GALLERY: `${process.cwd()}/.cache/gallery-fresh.json`,
        OUT_DIR: `${process.cwd()}/.cache/fresh-${v}`,
      },
      stdio: 'ignore',
    });
    const buildSeconds = Math.round((Date.now() - t3) / 100) / 10;
    const html = readFileSync(
      `.cache/fresh-${v}/jams/${SLUG}/entries/${String(N)}/index.html`,
      'utf8',
    );
    result[v] = {
      seconds:
        dump.status === 0 && b.status === 0 && html.includes(second)
          ? Math.round((dumpSeconds + buildSeconds) * 10) / 10
          : null,
      dumpSeconds,
      buildSeconds,
      how: 'dump the API + rebuild; the deploy upload comes on top',
    };
  }
} finally {
  stack.stop();
}

writeEvidence('freshness', {
  schema: 'l22-freshness.v1',
  measuredAt: new Date().toISOString(),
  path,
  results: result,
});
for (const [v, r] of Object.entries(result))
  console.log(`freshness ${v}: ${String((r as { seconds: number | null }).seconds)} s`);
