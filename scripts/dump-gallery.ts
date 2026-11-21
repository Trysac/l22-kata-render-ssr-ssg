/**
 * data/gallery.json — the build-time snapshot of the static variants (L22 §3, §4): starts L13's
 * server, loads the spec seed through the public API, then reads jams, entries and leaderboards
 * through the same `apiSource` the dynamic variants use. Only fields the gallery shows are kept.
 *
 *   node scripts/dump-gallery.ts            (port 22201)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { apiSource, collect } from '../packages/data/src/index.ts';
import { startL13 } from './l13-server.ts';

const meta = JSON.parse(
  readFileSync('vendor/katajam-spec/seed/snapshot/katajam-seed-v1.ndjson', 'utf8').split('\n')[0] ??
    '{}',
) as { finalClock: string };

// KATAJAM_API reads an API that is already running (the freshness benchmark changes data there);
// otherwise a fresh L13 is started and seeded.
const l13 = process.env.KATAJAM_API ? null : await startL13(22201);
try {
  const url = process.env.KATAJAM_API ?? l13?.url ?? '';
  const g = await collect(apiSource(url), meta.finalClock, 'katajam-seed-v1 via L13 00e684a');
  mkdirSync('data', { recursive: true });
  const out = process.env.GALLERY_OUT ?? 'data/gallery.json';
  writeFileSync(out, JSON.stringify(g) + '\n');
  console.log(
    `dump: ${String(g.jams.length)} jams, ${String(g.entries.length)} entries, ${String(g.boards.length)} boards → ${out}`,
  );
} finally {
  l13?.stop();
}
