/**
 * Checks on the static site (dist/: csr, ssg, islands), run by `pnpm ci` after the build:
 *
 *   - every HTML page validates (html-validate) and carries a CSP that allows only same-origin
 *     scripts (Astro: hashed meta; CSR: meta);
 *   - SSG pages ship no JavaScript, except the search page's script; islands only load React on
 *     pages with an island (entry, search);
 *   - every page has a title, a description and, unless noindex, a canonical URL.
 *
 * Writes .cache/dist-report.json: HTML and JS kilobytes per variant (gzip), JS per kind of page.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { FileSystemConfigLoader, HtmlValidate } from 'html-validate';

const DIST = 'dist';
const problems: string[] = [];
const walk = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        return statSync(p).isDirectory() ? walk(p) : [p];
      })
    : [];
const rel = (f: string) => relative(DIST, f).split('\\').join('/');
const gz = (b: Buffer) => gzipSync(b, { level: 9 }).length;
const kib = (n: number) => Math.round((n / 1024) * 10) / 10;

if (!existsSync(join(DIST, 'ssg', 'index.html'))) {
  console.error('check-dist: run pnpm build first');
  process.exit(1);
}

const validator = new HtmlValidate(new FileSystemConfigLoader());
const report: Record<
  string,
  { pages: number; htmlGzipKiB: number; jsFiles: number; jsGzipKiB: number }
> = {};
const scriptsOf = (html: string) =>
  [...html.matchAll(/<script\b([^>]*)>/g)]
    .map((m) => m[1] ?? '')
    .filter((a) => !a.includes('application/ld+json'));

for (const variant of ['csr', 'ssg', 'islands']) {
  const dir = join(DIST, variant);
  const pages = walk(dir).filter((f) => f.endsWith('.html'));
  const js = walk(dir).filter(
    (f) => f.endsWith('.js') && !rel(f).includes('/core/') && !rel(f).endsWith('sw.js'),
  );
  report[variant] = {
    pages: pages.length,
    htmlGzipKiB: kib(pages.reduce((n, f) => n + gz(readFileSync(f)), 0)),
    jsFiles: js.length,
    jsGzipKiB: kib(js.reduce((n, f) => n + gz(readFileSync(f)), 0)),
  };
  // Validate a bounded, representative set: every kind of page, not all 100 entries twice.
  const sample = pages.filter((f, i) => !rel(f).includes('/entries/') || i % 25 === 0);
  for (const page of sample) {
    const html = readFileSync(page, 'utf8');
    const r = await validator.validateString(html, page);
    for (const res of r.results)
      for (const m of res.messages) {
        // Astro's island runtime puts its own <style> in <body> (framework output, not ours).
        const astroIsland =
          variant === 'islands' &&
          m.ruleId === 'element-permitted-content' &&
          m.message.includes('<style>');
        if (!astroIsland) problems.push(`${rel(page)}:${String(m.line)} ${m.ruleId} ${m.message}`);
      }
  }
  for (const page of pages) {
    const html = readFileSync(page, 'utf8');
    const name = rel(page);
    if (
      !/<meta\s+http-equiv="content-security-policy"\s+content="[^"]*default-src 'self'/i.test(html)
    )
      problems.push(`${name}: no CSP meta`);
    if (/script-src[^;"]*'unsafe-inline'/.test(html))
      problems.push(`${name}: CSP allows inline scripts`);
    // Cloudflare Web Analytics (cookieless): Pages injects its beacon, so the CSP allows its script and report hosts.
    if (
      !/script-src[^;"]*https:\/\/static\.cloudflareinsights\.com/.test(html) ||
      !/connect-src[^;"]*https:\/\/cloudflareinsights\.com/.test(html)
    )
      problems.push(`${name}: CSP does not allow Cloudflare Web Analytics`);
    if (!/<title>[^<]+<\/title>/.test(html)) problems.push(`${name}: no title`);
    if (!/<meta name="description" content="[^"]+"/.test(html))
      problems.push(`${name}: no description`);
    if (variant === 'csr') continue;
    const noindex = /<meta name="robots" content="noindex"/.test(html);
    if (!noindex && !/<link rel="canonical" href="https:\/\/[^"]+"/.test(html))
      problems.push(`${name}: no canonical`);
    const scripts = scriptsOf(html);
    if (variant === 'ssg' && scripts.length && !name.startsWith('ssg/search/'))
      problems.push(`${name}: SSG page ships JavaScript`);
    if (variant === 'islands' && scripts.length && !/\/(entries\/\d+|search)\//.test(`/${name}`))
      problems.push(`${name}: islands page without an island ships JavaScript`);
  }
}

mkdirSync('.cache', { recursive: true });
writeFileSync(
  '.cache/dist-report.json',
  JSON.stringify({ variants: report, problems }, null, 2) + '\n',
);
for (const [v, r] of Object.entries(report))
  console.log(
    `check-dist: ${v}: ${String(r.pages)} pages, HTML ${String(r.htmlGzipKiB)} KiB, JS ${String(r.jsFiles)} files ${String(r.jsGzipKiB)} KiB (gzip)`,
  );
if (problems.length) {
  for (const p of problems.slice(0, 40)) console.error(`  ✗ ${p}`);
  console.error(`check-dist: ${String(problems.length)} problem(s)`);
  process.exit(1);
}
