// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchIndex, type Entry, type Gallery } from '../../packages/data/src/index.ts';
import {
  allPaths,
  BENCH_PATHS,
  jsonLdText,
  meta,
  paths,
  VARIANTS,
} from '../../packages/routes/src/index.ts';
import {
  BoardView,
  coverSrc,
  EntryView,
  formatDate,
  GalleryProvider,
  Home,
  JamView,
  Layout,
  LikeButton,
  MethodView,
  NotFoundView,
  phaseLabel,
  SearchApp,
  SearchView,
} from '../../packages/ui/src/index.tsx';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const g = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', '..', 'data', 'gallery.json'), 'utf8'),
) as Gallery;
const jam = g.jams.find((j) => j.slug === 'winter-echoes-2027')!;
const board = g.boards.find((b) => b.jamSlug === jam.slug)!;
const entry = g.entries.find((e) => e.jamSlug === jam.slug && e.n === 23)!;
const html = (node: React.ReactNode, base = '/ssg/') =>
  renderToStaticMarkup(
    <GalleryProvider variant="ssg" base={base}>
      {node}
    </GalleryProvider>,
  );

afterEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('routes', () => {
  it('builds the same paths under any base, always ending with a slash', () => {
    const p = paths('/ssg/');
    expect(p.home()).toBe('/ssg/');
    expect(p.jam('tiny-worlds-2027')).toBe('/ssg/jams/tiny-worlds-2027/');
    expect(p.entry('a-b-c', 7)).toBe('/ssg/jams/a-b-c/entries/7/');
    expect(p.board('a-b-c')).toBe('/ssg/jams/a-b-c/leaderboard/');
    expect(p.search()).toBe('/ssg/search/');
    expect(p.search({ q: 'x y', jam: 'j-k-l', ai: 'used' })).toBe(
      '/ssg/search/?q=x+y&jam=j-k-l&ai=used',
    );
    expect(paths().home()).toBe('/');
  });
  it('lists every indexable path, and the benchmark paths exist in the seed', () => {
    const all = allPaths(g);
    expect(all.length).toBe(3 + g.jams.length + g.boards.length + g.entries.length);
    for (const b of BENCH_PATHS) {
      const path = b.split('?')[0] ?? b;
      expect(all.includes(path) || path === '/search/').toBe(true);
    }
    expect(Object.keys(VARIANTS)).toEqual(['csr', 'ssr', 'ssg', 'isr', 'islands']);
  });
  it('builds titles, descriptions and JSON-LD for every kind of page', () => {
    const m = meta.entry(jam, entry);
    expect(m.title).toBe('Silent editor by Wild Hares — Winter Echoes Jam 2027');
    expect(m.description.length).toBeLessThanOrEqual(155);
    expect(m.jsonLd).toMatchObject({ '@type': 'VideoGame', name: 'Silent editor' });
    expect(meta.home(g.jams).jsonLd).toMatchObject({ '@type': 'WebSite' });
    expect(meta.jam(jam, 37).jsonLd).toMatchObject({ '@type': 'Event' });
    expect(meta.board(jam).path).toBe('/jams/winter-echoes-2027/leaderboard/');
    expect(meta.search().path).toBe('/search/');
    expect(meta.method('isr').description).toContain('Next.js');
    expect(meta.notFound().noindex).toBe(true);
    const long = meta.entry(jam, { ...entry, description: 'x'.repeat(400) });
    expect(long.description.endsWith('…')).toBe(true);
  });
  it('JSON-LD text cannot close its script element (malicious titles)', () => {
    const text = jsonLdText({ name: '</script><script>alert(1)</script>&' });
    expect(text).not.toContain('<');
    expect(text).not.toContain('>');
    expect(JSON.parse(text)).toEqual({ name: '</script><script>alert(1)</script>&' });
  });
});

describe('ui components (server rendering)', () => {
  it('escapes malicious seed content and keeps covers out of the DOM', () => {
    const evil: Entry = {
      ...entry,
      title: '<img src=x onerror=alert(1)>',
      teamName: '<script>alert(2)</script>',
      description: '"><script>alert(3)</script>',
      coverSvg: '<svg onload="alert(4)"><script>alert(5)</script></svg>',
    };
    const out = html(<EntryView jam={jam} entry={evil} canonical="https://x.test/" />);
    expect(out).not.toMatch(/<script/);
    expect(out).not.toMatch(/<img src=x/);
    expect(out).not.toContain('<svg');
    expect(out).toContain('src="data:image/svg+xml;charset=utf-8,');
    expect(coverSrc('<svg/>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E');
  });
  it('renders the pages with the variant base in every link', () => {
    const counts = { [jam.slug]: 37 };
    const out = html(
      <Layout generatedAt={g.asOf}>
        <Home jams={g.jams} counts={counts} />
        <JamView jam={jam} entries={g.entries.filter((e) => e.jamSlug === jam.slug)} />
        <BoardView jam={jam} board={board} />
        <NotFoundView />
        <MethodView details={[['a', 'b']]} />
      </Layout>,
    );
    expect(out).toContain('href="/ssg/jams/winter-echoes-2027/"');
    expect(out).toContain('href="/ssg/jams/winter-echoes-2027/entries/23/"');
    expect(out).toContain('Final ranking.');
    expect(out).toContain('Variant <strong>ssg</strong>');
    expect(out).not.toMatch(/href="\/jams/);
    expect(phaseLabel('results')).toBe('Results');
    expect(formatDate('2027-03-20T12:00:00Z')).toBe('20 Mar 2027');
  });
  it('CS1: shows the AI usage criterion and whether an entry is rated on it', () => {
    const aiJam = { ...jam, aiUsageCriterion: { enabled: true, weight: 3 } };
    expect(html(<JamView jam={aiJam} entries={[]} />)).toContain(
      'AI usage is rated only on entries that used AI',
    );
    const used = { ...entry, aiDeclaration: { used: true, tools: ['x'] } };
    expect(html(<EntryView jam={aiJam} entry={used} canonical="https://x.test/" />)).toContain(
      'Rated (×3)',
    );
    expect(html(<EntryView jam={aiJam} entry={entry} canonical="https://x.test/" />)).toContain(
      'Not rated: no AI declared',
    );
    expect(html(<EntryView jam={jam} entry={entry} canonical="https://x.test/" />)).not.toContain(
      'AI usage criterion',
    );
  });

  it('CS4: shows the submission deadline and the extensions applied', () => {
    const extended = {
      ...jam,
      extensions: [{ extendBy: { hours: 2 }, reason: 'Server outage', at: '2027-03-11T10:00:00Z' }],
    };
    const out = html(<JamView jam={extended} entries={[]} />);
    expect(out).toContain('Submission deadline');
    expect(out).toContain('+2 hours: Server outage');
    expect(html(<JamView jam={jam} entries={[]} />)).not.toContain('Extensions');
  });

  it('hides provisional scores and marks unranked final rows', () => {
    const provisional = g.boards.find((b) => b.status === 'provisional')!;
    expect(html(<BoardView jam={jam} board={provisional} />)).toContain('Hidden');
    const unranked = { ...board, rows: [{ ...board.rows[0]!, score: null, rank: null, n: 0 }] };
    expect(html(<BoardView jam={jam} board={unranked} />)).toContain('Not ranked');
  });
  it('renders the search form with results and an explicit status', () => {
    const out = html(
      <SearchView
        query={{ q: 'otter', ai: 'used' }}
        jams={g.jams}
        results={g.entries.slice(0, 2)}
      />,
    );
    expect(out).toContain('action="/ssg/search/"');
    expect(out).toContain('2 entries found.');
    expect(html(<SearchView query={{}} jams={g.jams} results={null} status="" />)).not.toContain(
      'g-results',
    );
  });
});

describe('client components', () => {
  it('the like button stores its state in this browser only', async () => {
    const el = document.createElement('div');
    document.body.append(el);
    const root = createRoot(el);
    await act(async () => {
      root.render(<LikeButton id="jam/1" />);
      await Promise.resolve();
    });
    const button = el.querySelector('button')!;
    expect(button.getAttribute('aria-pressed')).toBe('false');
    await act(async () => {
      button.click();
      await Promise.resolve();
    });
    expect(localStorage.getItem('gallery-like:jam/1')).toBe('1');
    expect(button.textContent).toContain('Liked');
    await act(async () => {
      button.click();
      await Promise.resolve();
    });
    expect(localStorage.getItem('gallery-like:jam/1')).toBeNull();
    root.unmount();
  });
  it('the search island loads the static index and filters it', async () => {
    history.replaceState(null, '', '/islands/search/?q=otter');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(searchIndex(g.entries)), { status: 200 }),
    );
    const el = document.createElement('div');
    document.body.append(el);
    const root = createRoot(el);
    await act(async () => {
      root.render(
        <SearchApp
          jams={g.jams}
          indexUrl="/islands/search-index.json"
          variant="islands"
          base="/islands/"
        />,
      );
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(el.querySelector('[role="status"]')?.textContent).toMatch(/\d+ entries found\./);
    expect(el.querySelector('.g-results a')?.getAttribute('href')).toMatch(/^\/islands\/jams\//);
    root.unmount();
  });
  it('the search island reports an index that cannot load', async () => {
    history.replaceState(null, '', '/islands/search/?q=otter');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 500 }));
    const el = document.createElement('div');
    document.body.append(el);
    const root = createRoot(el);
    await act(async () => {
      root.render(
        <SearchApp jams={g.jams} indexUrl="/x.json" variant="islands" base="/islands/" />,
      );
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(el.textContent).toContain('The search index could not be loaded.');
    root.unmount();
  });
});
