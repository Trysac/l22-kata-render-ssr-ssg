/**
 * The ISR variant's server: `next start` for apps/isr on 127.0.0.1:22204 (/isr/), reading L13's
 * API. REVALIDATE_SECRET opens the on-demand revalidation endpoint; without it the endpoint is
 * closed. A random secret is generated per run and written to .cache/revalidate-secret for the
 * freshness benchmark (never committed: .cache/ is ignored).
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const port = process.env.ISR_PORT ?? '22204';
const secret = process.env.REVALIDATE_SECRET ?? randomBytes(24).toString('hex');
mkdirSync(join(root, '.cache'), { recursive: true });
writeFileSync(join(root, '.cache', 'revalidate-secret'), secret);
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
const stop = () => child.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
process.on('exit', stop);
child.on('exit', (code) => process.exit(code ?? 0));
