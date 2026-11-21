/**
 * The local stack for tests and measurements (no Docker):
 *   L13 server, seeded          http://127.0.0.1:22201  (scripts/l13-server.ts)
 *   static variants             http://127.0.0.1:22202  dist/ with /csr/ from dist-bench/csr and
 *                               /csr/api/v1/ proxied to L13 (scripts/serve.ts)
 *   SSR (React Router)          http://127.0.0.1:22203  (when built)
 *   ISR (Next.js)               http://127.0.0.1:22204  (when built)
 * Runs until stopped; prints "stack ready" when every part answers.
 *
 *   node scripts/stack.ts [--no-ssr] [--no-isr]
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { startL13 } from './l13-server.ts';
import { killTree, requireFree } from './proc.ts';

export const PORTS = { l13: 22201, static: 22202, ssr: 22203, isr: 22204 } as const;
const root = join(import.meta.dirname, '..');
const api = `http://127.0.0.1:${String(PORTS.l13)}`;
const children: ChildProcess[] = [];

// A leftover server on any port would be measured instead of this build (code review CR-1).
for (const port of Object.values(PORTS)) await requireFree(port);
const l13 = await startL13(PORTS.l13);
children.push(l13.child);
const env = { ...process.env, KATAJAM_API: api };
children.push(
  spawn(process.execPath, ['scripts/serve.ts', 'dist', String(PORTS.static)], {
    cwd: root,
    stdio: 'ignore',
    env: {
      ...env,
      OVERLAY: '/csr/=dist-bench/csr',
      PROXY: `/csr/api/v1/=${api}/api/v1/`,
    },
  }),
);
const ssrBuilt = existsSync(join(root, 'apps', 'ssr', 'build', 'server', 'index.js'));
if (ssrBuilt && !process.argv.includes('--no-ssr'))
  children.push(
    spawn(process.execPath, ['scripts/serve-ssr.ts'], { cwd: root, stdio: 'ignore', env }),
  );
const isrBuilt = existsSync(join(root, 'apps', 'isr', '.next', 'BUILD_ID'));
if (isrBuilt && !process.argv.includes('--no-isr'))
  children.push(
    spawn(process.execPath, ['scripts/serve-isr.ts'], { cwd: root, stdio: 'ignore', env }),
  );

const wait = async (url: string) => {
  for (let i = 0; i < 150; i++) {
    try {
      if ((await fetch(url)).status < 500) return;
    } catch {
      /* not up */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`stack: ${url} did not answer`);
};
const stop = () => {
  for (const c of children) killTree(c);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
process.on('exit', stop);
try {
  await wait(`http://127.0.0.1:${String(PORTS.static)}/ssg/`);
  if (ssrBuilt) await wait(`http://127.0.0.1:${String(PORTS.ssr)}/`);
  if (isrBuilt) await wait(`http://127.0.0.1:${String(PORTS.isr)}/`);
} catch (e) {
  console.error(e);
  stop();
  process.exit(1);
}
console.log('stack ready');
