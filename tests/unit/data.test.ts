import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  apiSource,
  collect,
  featured,
  fromIndex,
  httpsOnly,
  parseN,
  parseSearch,
  search,
  searchIndex,
  snapshotSource,
  type Entry,
  type Gallery,
  type Jam,
} from '../../packages/data/src/index.ts';
import { prng, scaleGallery } from '../../packages/data/src/scale.ts';

const root = join(import.meta.dirname, '..', '..');
const gallery = JSON.parse(readFileSync(join(root, 'data', 'gallery.json'), 'utf8')) as Gallery;

const entry = (over: Partial<Entry> = {}): Entry => ({
  jamSlug: 'jam-one',
  n: 1,
  title: 'Café Otter',
  description: 'A small game about rivers',
  teamName: 'Brave Owls',
  aiDeclaration: { used: false, tools: [] },
  coverSvg: '<svg/>',
  buildUrl: 'https://b.test/1',
  sourceUrl: 'https://s.test/1',
  late: false,
  version: 1,
  updatedAt: '2027-01-01T00:00:00Z',
  ...over,
});

describe('search (every variant)', () => {
  const entries = [
    entry(),
    entry({
      n: 2,
      title: 'Night Lantern',
      teamName: 'Wild Otters',
      aiDeclaration: { used: true, tools: ['x'] },
    }),
    entry({ n: 1, jamSlug: 'jam-two', title: 'Desert Echo', description: 'otters everywhere' }),
  ];
  it('matches words in title, team and description, ignoring case and accents', () => {
    expect(search(entries, { q: 'cafe' }).map((e) => e.title)).toEqual(['Café Otter']);
    expect(search(entries, { q: 'OTTER' }).length).toBe(3);
    expect(search(entries, { q: 'otter night' }).map((e) => e.title)).toEqual(['Night Lantern']);
  });
  it('filters by jam and by AI use, and caps the results', () => {
    expect(search(entries, { jam: 'jam-two' }).map((e) => e.title)).toEqual(['Desert Echo']);
    expect(search(entries, { ai: 'used' }).map((e) => e.n)).toEqual([2]);
    expect(search(entries, { ai: 'not-used' }).length).toBe(2);
    expect(search(entries, {}, 1).length).toBe(1);
  });
  it('parses the query string and ignores junk', () => {
    expect(parseSearch(new URLSearchParams('q=otter&jam=tiny-worlds-2027&ai=used'))).toEqual({
      q: 'otter',
      jam: 'tiny-worlds-2027',
      ai: 'used',
    });
    expect(parseSearch(new URLSearchParams('jam=../../etc&ai=maybe'))).toEqual({});
    expect(parseSearch(new URLSearchParams(`q=${'a'.repeat(500)}`)).q?.length).toBe(100);
  });
  it('the static index round-trips what search needs', () => {
    const back = fromIndex(searchIndex(entries));
    expect(search(back, { q: 'otter', ai: 'used' }).map((e) => e.title)).toEqual(['Night Lantern']);
  });
  it('never returns an entry that misses a word (property)', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 8 }), (q) => {
        for (const e of search(gallery.entries, { q }))
          for (const w of q.toLowerCase().split(/\s+/).filter(Boolean))
            expect(
              `${e.title} ${e.teamName} ${e.description}`
                .normalize('NFD')
                .replace(/[̀-ͯ]/g, '')
                .toLowerCase(),
            ).toContain(w.normalize('NFD').replace(/[̀-ͯ]/g, ''));
      }),
      { numRuns: 60 },
    );
  });
});

describe('untrusted values from the data', () => {
  it('keeps only https links', () => {
    expect(httpsOnly('https://b.test/x')).toBe('https://b.test/x');
    expect(httpsOnly('javascript:alert(1)')).toBe('');
    expect(httpsOnly('http://b.test/x')).toBe('');
    expect(httpsOnly('data:text/html,<script>')).toBe('');
    expect(httpsOnly('not a url')).toBe('');
  });
  it('accepts entry positions as plain positive integers only', () => {
    expect(parseN('1')).toBe(1);
    expect(parseN('37')).toBe(37);
    for (const bad of ['0', '01', '1e0', '1.0', '-1', '', undefined, '9999999'])
      expect(parseN(bad)).toBeNull();
  });
});

describe('the seed snapshot (data/gallery.json)', () => {
  it('has the three seed jams, positions 1..n per jam and one board per jam', () => {
    expect(gallery.schema).toBe('katajam-gallery.v1');
    expect(gallery.jams.map((j) => j.slug).sort()).toEqual([
      'handmade-spring-2027',
      'tiny-worlds-2027',
      'winter-echoes-2027',
    ]);
    for (const j of gallery.jams) {
      const ns = gallery.entries.filter((e) => e.jamSlug === j.slug).map((e) => e.n);
      expect(ns).toEqual(ns.map((_, i) => i + 1));
    }
    expect(gallery.boards).toHaveLength(3);
    const final = gallery.boards.find((b) => b.status === 'final');
    expect(final?.rows[0]).toMatchObject({
      rank: 1,
      title: 'Silent editor',
      teamName: 'Wild Hares',
    });
  });
  it('featured() lists jams with results first', () => {
    expect(featured(gallery.jams)[0]?.slug).toBe('winter-echoes-2027');
    expect(featured([{ ...gallery.jams[0], phase: 'draft' } as Jam])).toEqual([]);
  });
  it('snapshotSource answers like the API source', async () => {
    const src = snapshotSource(gallery);
    expect((await src.jams()).length).toBe(3);
    expect((await src.entry('winter-echoes-2027', 23))?.title).toBe('Silent editor');
    expect(await src.entry('winter-echoes-2027', 999)).toBeNull();
    expect(await src.jam('nope')).toBeNull();
    expect(await src.entries('nope')).toEqual([]);
    expect(await src.board('nope')).toBeNull();
    expect((await src.allEntries()).length).toBe(gallery.entries.length);
  });
});

describe('apiSource (openapi-fetch against a fake API)', () => {
  const jam = gallery.jams.find((j) => j.slug === 'winter-echoes-2027') as Jam;
  const subs = [
    {
      id: 's1',
      jamSlug: jam.slug,
      teamName: 'A',
      title: 'First',
      description: 'd',
      buildUrl: 'b',
      sourceUrl: 's',
      aiDeclaration: { used: false, tools: [] },
      version: 1,
      late: false,
      coverSvg: '<svg/>',
      updatedAt: 'x',
    },
    {
      id: 's2',
      jamSlug: jam.slug,
      teamName: 'B',
      title: 'Second',
      description: 'd',
      buildUrl: 'b',
      sourceUrl: 's',
      aiDeclaration: { used: true, tools: ['t'] },
      version: 2,
      late: true,
      coverSvg: '<svg/>',
      updatedAt: 'y',
    },
  ];
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const fake = (async (input: Request) => {
    const u = new URL(input.url);
    const p = u.pathname;
    if (p === '/api/v1/jams') return json({ data: [jam], nextCursor: null });
    if (p === `/api/v1/jams/${jam.slug}`) return json(jam);
    if (p === `/api/v1/jams/${jam.slug}/submissions`)
      // Two pages, to exercise the cursor.
      return u.searchParams.get('cursor')
        ? json({ data: [subs[1]], nextCursor: null })
        : json({ data: [subs[0]], nextCursor: 'c2' });
    if (p === `/api/v1/jams/${jam.slug}/leaderboard`)
      return json({
        jamSlug: jam.slug,
        status: 'final',
        entries: [
          { submissionId: 's2', teamName: 'B', ratingsCount: 3, rank: 1, score: 4.5 },
          { submissionId: 'gone', teamName: 'C', ratingsCount: 1, rank: null, score: null },
        ],
      });
    return json({ title: 'not found' }, 404);
  }) as typeof fetch;
  const src = apiSource('http://api.test/', { fetch: fake });

  it('numbers entries by their oldest-first position across pages', async () => {
    expect((await src.entries(jam.slug)).map((e) => [e.n, e.title])).toEqual([
      [1, 'First'],
      [2, 'Second'],
    ]);
    expect((await src.entry(jam.slug, 2))?.aiDeclaration.used).toBe(true);
    expect(await src.entry(jam.slug, 0)).toBeNull();
    expect(await src.entry(jam.slug, 1.5)).toBeNull();
  });
  it('maps the leaderboard to positions and titles', async () => {
    const b = await src.board(jam.slug);
    expect(b?.rows[0]).toEqual({
      rank: 1,
      n: 2,
      title: 'Second',
      teamName: 'B',
      score: 4.5,
      ratingsCount: 3,
    });
    expect(b?.rows[1]).toMatchObject({ n: 0, title: '' });
  });
  it('answers null for unknown jams and builds a whole gallery', async () => {
    expect(await src.jam('unknown-jam')).toBeNull();
    expect(await src.entries('unknown-jam')).toEqual([]);
    expect(await src.board('unknown-jam')).toBeNull();
    const g = await collect(src, '2027-03-20T12:00:00Z', 'fake');
    expect(g.entries).toHaveLength(2);
    expect(g.boards).toHaveLength(1);
    expect((await src.allEntries()).length).toBe(2);
  });
  it('fails loudly when the API errors', async () => {
    const broken = apiSource('http://api.test', {
      fetch: () => Promise.resolve(json({ title: 'boom' }, 500)),
    });
    await expect(broken.jams()).rejects.toThrow(/HTTP 500/);
    await expect(broken.jam('x-y-z')).rejects.toThrow(/HTTP 500/);
    await expect(broken.entries('x-y-z')).rejects.toThrow(/HTTP 500/);
  });
});

describe('scale set (u075 role)', () => {
  it('is deterministic and has the requested size', () => {
    const a = scaleGallery({ jams: 5, perJam: 4 });
    const b = scaleGallery({ jams: 5, perJam: 4 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.jams).toHaveLength(5);
    expect(a.entries).toHaveLength(20);
    expect(a.boards[0]?.rows.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
    expect(scaleGallery().entries).toHaveLength(10_000);
  });
  it('prng stays in [0, 1)', () => {
    const r = prng(7);
    for (let i = 0; i < 1000; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
