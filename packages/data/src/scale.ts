/**
 * The scale data set (L22 §3, the role of u075-synthetic-data): 500 jams × 20 entries = 10,000
 * entries in the same Gallery shape as the seed snapshot, from a seeded PRNG, so two runs give the
 * same bytes. Not versioned (sheet §4): `node scripts/scale.ts` writes data/scale/gallery.json.
 */
import type { Board, Entry, Gallery, Jam } from './index.ts';

/** mulberry32: small, fast, deterministic. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ADJ = [
  'Tiny',
  'Quiet',
  'Neon',
  'Lunar',
  'Velvet',
  'Rusty',
  'Pixel',
  'Cosmic',
  'Paper',
  'Wild',
  'Brave',
  'Byte',
];
const NOUN = [
  'Herons',
  'Otters',
  'Koi',
  'Hares',
  'Owls',
  'Foxes',
  'Moths',
  'Crows',
  'Wolves',
  'Newts',
  'Lynxes',
];
const WORDS = [
  'lantern',
  'echo',
  'garden',
  'orbit',
  'harbor',
  'thread',
  'signal',
  'meadow',
  'engine',
  'ember',
  'mirror',
  'tide',
  'atlas',
  'river',
  'clock',
  'voyage',
];
const THEMES = [
  'Small but alive',
  'Made by hand',
  'Echoes',
  'Hidden doors',
  'One button',
  'Out of time',
];

function cover(rand: () => number): string {
  const h = Math.floor(rand() * 360);
  const cells: string[] = [];
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 3; x++)
      if (rand() < 0.5) {
        cells.push(
          `<rect x="${String(20 + x * 32)}" y="${String(20 + y * 32)}" width="32" height="32"/>`,
        );
        if (x < 2)
          cells.push(
            `<rect x="${String(148 - x * 32)}" y="${String(20 + y * 32)}" width="32" height="32"/>`,
          );
      }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img"><rect width="200" height="200" fill="hsl(${String(h)} 55% 22%)"/><g fill="hsl(${String((h + 50) % 360)} 70% 62%)">${cells.join('')}</g></svg>`;
}

export function scaleGallery(
  opts: { jams?: number; perJam?: number; seed?: number } = {},
): Gallery {
  const nJams = opts.jams ?? 500;
  const perJam = opts.perJam ?? 20;
  const rand = prng(opts.seed ?? 2027);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)] as T;
  const jams: Jam[] = [];
  const entries: Entry[] = [];
  const boards: Board[] = [];
  for (let j = 0; j < nJams; j++) {
    const slug = `scale-jam-${String(j + 1).padStart(3, '0')}`;
    const day = String(1 + (j % 28)).padStart(2, '0');
    const month = String(1 + (Math.floor(j / 28) % 12)).padStart(2, '0');
    jams.push({
      slug,
      title: `Scale Jam ${String(j + 1)}`,
      phase: 'results',
      theme: pick(THEMES),
      timeZone: 'UTC',
      aiPolicy: pick(['allowed', 'disclosed', 'forbidden'] as const),
      criteria: [
        { key: 'fun', name: 'Fun', weight: 3 },
        { key: 'theme', name: 'Theme fit', weight: 2 },
      ],
      schedule: {
        startsAt: `2026-${month}-${day}T00:00:00Z`,
        submissionDeadline: `2026-${month}-${day}T12:00:00Z`,
        judgingEndsAt: `2026-${month}-${day}T23:00:00Z`,
      },
      createdAt: `2026-${month}-${day}T00:00:00Z`,
    });
    const rows: {
      n: number;
      title: string;
      teamName: string;
      score: number;
      ratingsCount: number;
    }[] = [];
    for (let i = 0; i < perJam; i++) {
      // Every 50th entry has a hostile title and team (sheet §8: malicious titles in the data set).
      const hostile = (j * perJam + i) % 50 === 0;
      const title = hostile
        ? '<script>alert(1)</script> "><img src=x onerror=alert(2)>'
        : `${pick(WORDS)} ${pick(WORDS)}`.replace(/^./, (c) => c.toUpperCase());
      const teamName = `${pick(ADJ)} ${pick(NOUN)}`;
      const used = rand() < 0.3;
      entries.push({
        jamSlug: slug,
        n: i + 1,
        title,
        description: Array.from({ length: 12 }, () => pick(WORDS)).join(' ') + '.',
        teamName,
        aiDeclaration: { used, tools: used ? ['an assistant'] : [] },
        coverSvg: cover(rand),
        buildUrl: `https://builds.example.test/${slug}/sub-${String(i + 1).padStart(3, '0')}`,
        sourceUrl: `https://code.example.test/${slug}/sub-${String(i + 1).padStart(3, '0')}`,
        late: false,
        version: 1,
        updatedAt: `2026-${month}-${day}T12:00:00Z`,
      });
      rows.push({
        n: i + 1,
        title,
        teamName,
        score: Math.round(rand() * 400 + 100) / 100,
        ratingsCount: 3 + Math.floor(rand() * 20),
      });
    }
    rows.sort((a, b) => b.score - a.score);
    boards.push({
      jamSlug: slug,
      status: 'final',
      rows: rows.map((r, k) => ({ rank: k + 1, ...r })),
    });
  }
  return {
    schema: 'katajam-gallery.v1',
    asOf: '2027-01-01T00:00:00Z',
    source: `synthetic scale set (${String(nJams)} jams × ${String(perJam)} entries, seed ${String(opts.seed ?? 2027)})`,
    jams,
    entries,
    boards,
  };
}
