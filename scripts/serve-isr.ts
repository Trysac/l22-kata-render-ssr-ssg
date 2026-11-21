/**
 * The ISR variant's server: `next start` for apps/isr on 127.0.0.1:22204 (/isr/), reading L13's
 * API. REVALIDATE_SECRET opens the on-demand revalidation endpoint; without it the endpoint is
 * closed. A random secret is generated per run and written to .cache/revalidate-secret for the
 * freshness benchmark (never committed: .cache/ is ignored).
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { killTree } from './proc.ts';

const root = join(import.meta.dirname, '..');
const port = process.env.ISR_PORT ?? '22204';
// A generated secret goes to .cache/ (owner-only, removed on exit) for the freshness benchmark; a
// secret given in REVALIDATE_SECRET is never written anywhere (security review SR-8).
const given = process.env.REVALIDATE_SECRET;
const secret = given ?? randomBytes(24).toString('hex');
const secretFile = join(root, '.cache', 'revalidate-secret');
if (!given) {
  mkdirSync(join(root, '.cache'), { recursive: true });
  writeFileSync(secretFile, secret, { mode: 0o600 });
}
const child = spawn(
  process.execPath,
  [
    join(root, 'apps', 'isr', 'node_modules', 'next', 'dist', 'bin', 'next'),
    'start',
    '-p',
    port,
    '-H',
    '127.0.0.1',
  ],
  {
    cwd: join(root, 'apps', 'isr'),
    stdio: 'inherit',
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: '1',
      REVALIDATE_SECRET: secret,
      KATAJAM_API: process.env.KATAJAM_API ?? 'http://127.0.0.1:22201',
    },
  },
);
const stop = () => {
  killTree(child);
  if (!given) rmSync(secretFile, { force: true });
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
process.on('exit', stop);
child.on('exit', (code) => process.exit(code ?? 0));
