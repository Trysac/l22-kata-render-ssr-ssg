/**
 * Minimal static server for dist/ (e2e, eval, metrics). Loopback only, port 22202 by default.
 * Mirrors Cloudflare Pages: directory index.html, nearest 404.html, gzip for text types, the rules of
 * dist/_headers (`*` splats and `:name` placeholders) and the 200 rewrites of dist/_redirects.
 *
 * For tests and measurements two optional switches (never part of the Pages site):
 *   OVERLAY=/csr/=dist-bench/csr        serve a path prefix from another folder
 *   PROXY=/csr/api/v1/=http://127.0.0.1:22201/api/v1/   forward a prefix to an HTTP API
 */
import { createServer, request } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = resolve(process.argv[2] ?? 'dist');
const port = Number(process.argv[3] ?? process.env.PORT ?? 22202);
const pair = (v: string | undefined) => {
  if (!v) return null;
  const i = v.indexOf('=');
  return { prefix: v.slice(0, i), target: v.slice(i + 1) };
};
const overlay = pair(process.env.OVERLAY);
const proxy = pair(process.env.PROXY);
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.yml': 'text/yaml',
  '.ndjson': 'application/x-ndjson',
  '.glb': 'model/gltf-binary',
  '.usdz': 'model/vnd.usdz+zip',
};

/** The deploy's _headers file (Cloudflare/Netlify syntax), so local runs cache like production. */
const rules: { pattern: string; headers: Record<string, string> }[] = [];
const headersFile = join(root, '_headers');
if (existsSync(headersFile))
  for (const line of readFileSync(headersFile, 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) rules.push({ pattern: line.trim(), headers: {} });
    else {
      const [k, ...v] = line.trim().split(':');
      const rule = rules.at(-1);
      if (rule && k) rule.headers[k.toLowerCase()] = v.join(':').trim();
    }
  }
const matches = (pattern: string, path: string) => {
  const p = pattern.split('/');
  const q = path.split('/');
  for (let i = 0; i < p.length; i++) {
    if (p[i] === '*') return true;
    if (q[i] === undefined) return false;
    if (!p[i]?.startsWith(':') && p[i] !== q[i]) return false;
  }
  return p.length === q.length;
};
const headersFor = (path: string) =>
  Object.assign(
    {},
    ...rules.filter((r) => matches(r.pattern, path)).map((r) => r.headers),
  ) as Record<string, string>;

/** `_redirects` lines with status 200 (rewrites); other statuses are not emulated. */
const rewrites: { from: string; to: string }[] = [];
const redirectsFile = join(root, '_redirects');
if (existsSync(redirectsFile))
  for (const line of readFileSync(redirectsFile, 'utf8').split(/\r?\n/)) {
    const [from, to, status] = line.trim().split(/\s+/);
    if (from && to && status === '200') rewrites.push({ from, to });
  }

createServer((req, res) => {
  const rawPath = new URL(req.url ?? '/', 'http://x');
  if (proxy && rawPath.pathname.startsWith(proxy.prefix)) {
    const target = new URL(
      proxy.target + rawPath.pathname.slice(proxy.prefix.length) + rawPath.search,
    );
    // Only the headers an API call needs go upstream; responses come back with the same safety
    // headers as the site (security review SR-5).
    const forward: Record<string, string> = { host: target.host };
    for (const h of ['accept', 'accept-encoding', 'content-type', 'authorization']) {
      const v = req.headers[h];
      if (typeof v === 'string') forward[h] = v;
    }
    const upstream = request(target, { method: req.method, headers: forward }, (up) => {
      res.writeHead(up.statusCode ?? 502, {
        ...up.headers,
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      });
      up.pipe(res);
    });
    upstream.on('error', () => {
      // An error after the headers went out can only close the response (code review CR-11).
      if (res.headersSent) res.destroy();
      else res.writeHead(502).end('bad gateway');
    });
    req.pipe(upstream);
    return;
  }
  let path: string;
  try {
    path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  } catch {
    res.writeHead(400).end('bad request');
    return;
  }
  const base = overlay && path.startsWith(overlay.prefix) ? resolve(overlay.target) : root;
  const rel = base === root ? path : path.slice((overlay?.prefix.length ?? 1) - 1);
  let file = normalize(join(base, rel));
  if (file !== base && !file.startsWith(base + sep)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  const headers: Record<string, string> = {
    'x-content-type-options': 'nosniff',
    'content-security-policy': "frame-ancestors 'none'",
    ...headersFor(path),
  };
  if (!existsSync(file)) {
    // _redirects 200 rewrites (Cloudflare Pages): a missing path served by another file.
    const rewrite = rewrites.find((r) => matches(r.from, path));
    if (rewrite) {
      const inOverlay = overlay !== null && rewrite.to.startsWith(overlay.prefix);
      file = inOverlay
        ? join(resolve(overlay.target), rewrite.to.slice(overlay.prefix.length - 1))
        : join(root, rewrite.to);
    }
  }
  if (!existsSync(file)) {
    // The nearest 404.html up the tree, as Cloudflare Pages does (each variant has its own).
    const parts = path.split('/').filter(Boolean);
    let nf = join(root, '404.html');
    for (let i = parts.length; i >= 0; i--) {
      const candidate = normalize(join(root, ...parts.slice(0, i), '404.html'));
      // Same containment as every other file: never a 404.html outside the site (SR-4).
      if (!candidate.startsWith(root + sep)) continue;
      if (existsSync(candidate)) {
        nf = candidate;
        break;
      }
    }
    res
      .writeHead(404, { ...headers, 'content-type': types['.html'] ?? 'text/html' })
      .end(existsSync(nf) ? readFileSync(nf) : 'not found');
    return;
  }
  const type = types[extname(file)] ?? 'application/octet-stream';
  const body = readFileSync(file);
  const compressible = /^(text\/|application\/(json|xml|manifest\+json)|image\/svg)/.test(type);
  if (compressible && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    res
      .writeHead(200, {
        ...headers,
        'content-type': type,
        'content-encoding': 'gzip',
        vary: 'Accept-Encoding',
      })
      .end(gzipSync(body));
    return;
  }
  res.writeHead(200, { ...headers, 'content-type': type }).end(body);
}).listen(port, '127.0.0.1', () => {
  console.log(`serving ${root} on http://127.0.0.1:${String(port)}`);
});
