/**
 * The KataJam API for the server-side variants and the data dump: L13's hexagonal server
 * (`apps/server/main.ts`), run from a read-only checkout of l13-kata-hexagonal-ddd pinned to
 * L13_COMMIT, with the memory store in test mode, seeded through the spec's public loader.
 *
 *   L13_DIR=../l13-kata-hexagonal-ddd   (default: sibling checkout)
 *
 * Node 24 has Temporal behind --harmony-temporal; L13 uses the global.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadSeed } from '../vendor/katajam-spec/seed/load-via-api.ts';
import { killTree } from './proc.ts';

/** L13 release tag v1.0.0 (until v1.0.1 of this repo: the untagged commit 00e684a). */
export const L13_COMMIT = '62d6838';
export const L13_DIR = resolve(
  process.env.L13_DIR ?? join(import.meta.dirname, '..', '..', 'l13-kata-hexagonal-ddd'),
);

export interface L13 {
  url: string;
  stop: () => void;
  child: ChildProcess;
}

/** Starts L13 on 127.0.0.1:<port>, waits until it answers, and loads the seed (unless `seed: false`). */
export async function startL13(port: number, opts: { seed?: boolean } = {}): Promise<L13> {
  if (!existsSync(join(L13_DIR, 'apps', 'server', 'main.ts')))
    throw new Error(`L13 checkout not found at ${L13_DIR} (set L13_DIR)`);
  const head = spawnSync('git', ['-C', L13_DIR, 'rev-parse', '--short', 'HEAD'], {
    encoding: 'utf8',
  }).stdout.trim();
  if (!head.startsWith(L13_COMMIT))
    console.warn(`l13: checkout is at ${head}, the kata was measured against ${L13_COMMIT}`);
  // Never reuse a server someone left running: its data may not be the seed (devlog E003).
  const busy = await fetch(`http://127.0.0.1:${String(port)}/`).then(
    () => true,
    () => false,
  );
  if (busy) throw new Error(`l13: port ${String(port)} is already in use; stop that process first`);
  const child = spawn(process.execPath, ['--harmony-temporal', 'apps/server/main.ts'], {
    cwd: L13_DIR,
    env: { ...process.env, KATAJAM_TEST_MODE: 'true', STORE: 'memory', KATAJAM_PORT: String(port) },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const url = `http://127.0.0.1:${String(port)}`;
  const stop = () => {
    killTree(child);
  };
  // Every failure path stops the child: a leftover L13 would hold the port (code review CR-6).
  try {
    let up = false;
    for (let i = 0; i < 150 && !up; i++) {
      if (child.exitCode !== null)
        throw new Error(`l13: server exited with ${String(child.exitCode)}`);
      up = await fetch(`${url}/api/v1/jams?limit=1`).then(
        (r) => r.ok,
        () => false,
      );
      if (!up) await new Promise((r) => setTimeout(r, 200));
    }
    if (!up) throw new Error('l13: server did not answer within 30 s');
    if (opts.seed !== false) {
      const r = await loadSeed(url, () => undefined);
      if (!r.ok) throw new Error('l13: seed did not load (fingerprint mismatch)');
    }
  } catch (e) {
    stop();
    throw e;
  }
  return { url, stop, child };
}
