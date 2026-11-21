/**
 * The SSR variant's server: Node's http with React Router's request listener, a fresh CSP nonce per
 * request (through the router context), and the client assets from apps/ssr/build/client.
 * Responses are gzip-compressed, as a production server or CDN would (the static variants are
 * served compressed and `next start` compresses by default): devlog E016.
 *
 *   KATAJAM_API=http://127.0.0.1:22201 node scripts/serve-ssr.ts   → http://127.0.0.1:22203/ssr/
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import compression from 'compression';
import { createRequestListener } from '@react-router/node';
import { RouterContextProvider, type ServerBuild } from 'react-router';

const app = join(import.meta.dirname, '..', 'apps', 'ssr', 'build');
const port = Number(process.env.SSR_PORT ?? 22203);
const build = (await import(pathToFileURL(join(app, 'server', 'index.js')).href)) as ServerBuild & {
  entry: { module: { nonceContext: Parameters<RouterContextProvider['set']>[0] } };
};
const nonceContext = build.entry.module.nonceContext;
const listener = createRequestListener({
  build,
  mode: 'production',
  getLoadContext: () => {
    const ctx = new RouterContextProvider();
    ctx.set(nonceContext, randomBytes(16).toString('base64'));
    return ctx;
  },
});
const types: Record<string, string> = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
};
const client = join(app, 'client');

const gzip = compression();

createServer((req, res) => {
  gzip(req as never, res as never, () => {
    handle(req, res);
  });
}).listen(port, '127.0.0.1', () => {
  console.log(`ssr on http://127.0.0.1:${String(port)}/ssr/`);
});

function handle(req: IncomingMessage, res: ServerResponse) {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (path.startsWith('/ssr/assets/')) {
    const file = normalize(join(client, path.slice('/ssr'.length)));
    if (file.startsWith(client + sep) && existsSync(file) && statSync(file).isFile()) {
      res.writeHead(200, {
        'content-type': types[extname(file)] ?? 'application/octet-stream',
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
      });
      res.end(readFileSync(file));
      return;
    }
  }
  if (path === '/') {
    res.writeHead(302, { location: '/ssr/' }).end();
    return;
  }
  listener(req, res);
}
