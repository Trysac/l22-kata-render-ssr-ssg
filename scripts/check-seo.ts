/**
 * Technical SEO, measured the way a crawler sees each variant: HTML without JavaScript (L22 §7).
 * For ssg, islands, ssr and isr it reads the sitemap, fetches every listed page and checks:
 * unique title and description, canonical URL of the page itself, Open Graph title and URL,
 * JSON-LD that parses, the sitemap lists every gallery page, and no internal link is broken.
 * CSR is fetched the same way and reported as what it is: an empty shell without JavaScript.
 *
 * Starts the local stack (scripts/stack.ts) when it is not running. Writes evidence/seo.json.
 *
 *   node scripts/check-seo.ts
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Gallery } from '../packages/data/src/index.ts';
import { allPaths } from '../packages/routes/src/index.ts';
import { killTree } from './proc.ts';

const SITE = 'https://render.example.com';
const ORIGINS = {
  ssg: 'http://127.0.0.1:22202',
  islands: 'http://127.0.0.1:22202',
  csr: 'http://127.0.0.1:22202',
  ssr: 'http://127.0.0.1:22203',
  isr: 'http://127.0.0.1:22204',
} as const;
type V = keyof typeof ORIGINS;

const g = JSON.parse(readFileSync('data/gallery.json', 'utf8')) as Gallery;
const expected = allPaths(g).filter((p) => !p.startsWith('/search/'));

async function up(url: string) {
  try {
    return (await fetch(url)).status < 500;
  } catch {
    return false;
  }
}

let stack: ChildProcess | null = null;
if (!(await up(`${ORIGINS.isr}/isr/`)) || !(await up(`${ORIGINS.ssg}/ssg/`))) {
  stack = spawn(process.execPath, ['scripts/stack.ts'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((resolve, reject) => {
    stack?.stdout?.on('data', (d: Buffer) => {
      if (d.toString().includes('stack ready')) resolve();
    });
    stack?.on('exit', () => {
      reject(new Error('stack exited'));
    });
  });
}

const attr = (html: string, re: RegExp) => re.exec(html)?.[1] ?? null;
const decode = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

interface Result {
  pagesChecked: number;
  indexableWithoutJs: number;
  duplicateTitles: number;
  duplicateDescriptions: number;
  missingCanonical: number;
  wrongCanonical: number;
  missingOpenGraph: number;
  invalidJsonLd: number;
  jsonLdBlocks: number;
  sitemapMissing: number;
  brokenLinks: number;
  problems: string[];
}

const results: Partial<Record<V, Result>> = {};
const status = new Map<string, number>();
async function statusOf(url: string): Promise<number> {
  const known = status.get(url);
  if (known !== undefined) return known;
  const s = (await fetch(url, { redirect: 'manual' })).status;
  status.set(url, s);
  return s;
}

try {
  for (const v of ['ssg', 'islands', 'ssr', 'isr'] as const) {
    const origin = ORIGINS[v];
    const base = `/${v}`;
    const r: Result = {
      pagesChecked: 0,
      indexableWithoutJs: 0,
      duplicateTitles: 0,
      duplicateDescriptions: 0,
      missingCanonical: 0,
      wrongCanonical: 0,
      missingOpenGraph: 0,
      invalidJsonLd: 0,
      jsonLdBlocks: 0,
      sitemapMissing: 0,
      brokenLinks: 0,
      problems: [],
    };
    const sitemap = await (await fetch(`${origin}${base}/sitemap.xml`)).text();
    const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (m) => new URL(m[1] ?? '').pathname,
    );
    for (const p of expected)
      if (!listed.includes(`${base}${p}`)) {
        r.sitemapMissing++;
        r.problems.push(`sitemap misses ${base}${p}`);
      }
    const titles = new Map<string, string>();
    const descriptions = new Map<string, string>();
    const links = new Set<string>();
    for (const path of listed) {
      const res = await fetch(`${origin}${path}`);
      const html = await res.text();
      r.pagesChecked++;
      if (res.status !== 200) r.problems.push(`${path}: HTTP ${String(res.status)}`);
      const title = attr(html, /<title>([^<]*)<\/title>/);
      const h1 = /<h1[^>]*>[^<]+/.test(html);
      if (title && h1) r.indexableWithoutJs++;
      const desc = attr(html, /<meta name="description" content="([^"]*)"/);
      if (title) {
        if (titles.has(title)) r.duplicateTitles++;
        titles.set(title, path);
      }
      if (desc) {
        if (descriptions.has(desc)) r.duplicateDescriptions++;
        descriptions.set(desc, path);
      }
      const canonical = attr(html, /<link rel="canonical" href="([^"]+)"/);
      if (!canonical) r.missingCanonical++;
      else if (canonical !== `${SITE}${path}`) {
        r.wrongCanonical++;
        r.problems.push(`${path}: canonical ${canonical}`);
      }
      if (
        !/<meta property="og:title" content="[^"]+"/.test(html) ||
        !/<meta property="og:url" content="[^"]+"/.test(html)
      )
        r.missingOpenGraph++;
      for (const m of html.matchAll(
        /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      )) {
        r.jsonLdBlocks++;
        try {
          JSON.parse(decode(m[1] ?? ''));
        } catch {
          r.invalidJsonLd++;
          r.problems.push(`${path}: JSON-LD does not parse`);
        }
      }
      for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
        const href = m[1] ?? '';
        if (href.startsWith(base)) links.add(href);
      }
    }
    for (const href of links) {
      const s = await statusOf(`${origin}${href}`);
      if (s >= 400) {
        r.brokenLinks++;
        r.problems.push(`broken link ${href} (${String(s)})`);
      }
    }
    results[v] = r;
  }
  // CSR: what a crawler without JavaScript receives for an entry page.
  const csr = await (await fetch(`${ORIGINS.csr}/csr/jams/winter-echoes-2027/entries/23/`)).text();
  results.csr = {
    pagesChecked: 1,
    indexableWithoutJs: /<h1/.test(csr) ? 1 : 0,
    duplicateTitles: 0,
    duplicateDescriptions: 0,
    missingCanonical: /rel="canonical"/.test(csr) ? 0 : 1,
    wrongCanonical: 0,
    missingOpenGraph: /property="og:title"/.test(csr) ? 0 : 1,
    invalidJsonLd: 0,
    jsonLdBlocks: 0,
    sitemapMissing: expected.length,
    brokenLinks: 0,
    problems: [
      'client-rendered: the HTML is an empty shell; title and content appear only with JavaScript',
    ],
  };
} finally {
  killTree(stack);
}

mkdirSync('evidence', { recursive: true });
writeFileSync(
  'evidence/seo.json',
  JSON.stringify(
    {
      schema: 'l22-seo.v1',
      measuredAt: new Date().toISOString(),
      commit: spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
        encoding: 'utf8',
      }).stdout.trim(),
      expectedPages: expected.length,
      results,
    },
    null,
    2,
  ) + '\n',
);
let failed = false;
for (const [v, r] of Object.entries(results)) {
  console.log(
    `seo ${v}: ${String(r.pagesChecked)} pages, ${String(r.indexableWithoutJs)} indexable without JS, ${String(r.brokenLinks)} broken links, ${String(r.duplicateTitles)} duplicate titles, ${String(r.invalidJsonLd)}/${String(r.jsonLdBlocks)} invalid JSON-LD, sitemap missing ${String(r.sitemapMissing)}`,
  );
  if (v !== 'csr' && (r.problems.length || r.indexableWithoutJs !== r.pagesChecked)) {
    failed = true;
    for (const p of r.problems.slice(0, 10)) console.error(`  ✗ ${v}: ${p}`);
  }
}
process.exit(failed ? 1 : 0);
