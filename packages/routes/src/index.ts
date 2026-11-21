/**
 * The public routes, identical in the five variants (L22 §5, docs/routes.md), so e2e, SEO checks
 * and Lighthouse run on one URL list. Every path ends with a slash; `base` is the variant's prefix
 * (`/ssg/`, `/csr/`, … or `/` when it has its own origin).
 */
import type { Entry, Gallery, Jam, SearchQuery } from '@gallery/data';

export type Variant = 'csr' | 'ssr' | 'ssg' | 'isr' | 'islands';

export const VARIANTS: Record<Variant, { strategy: string; framework: string }> = {
  csr: {
    strategy: 'Client-side rendering (SPA)',
    framework: 'Vite 8 + React Router 8 (library mode)',
  },
  ssr: {
    strategy: 'Server-side rendering with streaming',
    framework: 'React Router 8 (framework mode) on Node 24',
  },
  ssg: { strategy: 'Static site generation', framework: 'Astro 7, no client JavaScript' },
  isr: { strategy: 'Incremental static regeneration', framework: 'Next.js 16 App Router' },
  islands: {
    strategy: 'Static pages with interactive islands',
    framework: 'Astro 7 + React islands',
  },
};

const join = (base: string, path: string) => `${base.replace(/\/$/, '')}${path}`;

export function paths(base = '/') {
  return {
    home: () => join(base, '/'),
    jam: (slug: string) => join(base, `/jams/${encodeURIComponent(slug)}/`),
    entry: (slug: string, n: number) =>
      join(base, `/jams/${encodeURIComponent(slug)}/entries/${String(n)}/`),
    board: (slug: string) => join(base, `/jams/${encodeURIComponent(slug)}/leaderboard/`),
    search: (q: SearchQuery = {}) => {
      const p = new URLSearchParams();
      if (q.q) p.set('q', q.q);
      if (q.jam) p.set('jam', q.jam);
      if (q.ai) p.set('ai', q.ai);
      const s = p.toString();
      return join(base, `/search/${s ? `?${s}` : ''}`);
    },
    method: () => join(base, '/method/'),
  };
}
export type Paths = ReturnType<typeof paths>;

/** Every indexable URL path of a gallery (sitemap, link checks). */
export function allPaths(g: Pick<Gallery, 'jams' | 'entries' | 'boards'>, base = '/'): string[] {
  const p = paths(base);
  return [
    p.home(),
    p.search(),
    p.method(),
    ...g.jams.map((j) => p.jam(j.slug)),
    ...g.boards.map((b) => p.board(b.jamSlug)),
    ...g.entries.map((e) => p.entry(e.jamSlug, e.n)),
  ];
}

/** The six representative URLs of the benchmarks (L22 §9), on the seed snapshot. */
export const BENCH_PATHS = [
  '/',
  '/jams/winter-echoes-2027/',
  '/jams/winter-echoes-2027/entries/23/',
  '/jams/winter-echoes-2027/leaderboard/',
  '/jams/tiny-worlds-2027/entries/1/',
  '/search/?q=a',
] as const;

// ------------------------------------------------------------------ SEO (every variant)

export interface PageMeta {
  title: string;
  description: string;
  /** Path relative to the site origin (canonical = origin + base + path). */
  path: string;
  jsonLd: Record<string, unknown> | null;
  noindex?: boolean;
}

const clip = (s: string, n = 155) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export const meta = {
  home: (jams: readonly Jam[]): PageMeta => ({
    title: 'KataJam gallery — games from community jams',
    description: `Browse ${String(jams.length)} game jams, their entries and final rankings.`,
    path: '/',
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'KataJam gallery' },
  }),
  jam: (jam: Jam, count: number): PageMeta => ({
    title: `${jam.title} — KataJam gallery`,
    description: clip(
      `${jam.title}: ${String(count)} entries. Theme: ${jam.theme ?? 'revealed when the jam starts'}.`,
    ),
    path: `/jams/${jam.slug}/`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: jam.title,
      startDate: jam.schedule.startsAt,
      endDate: jam.schedule.judgingEndsAt,
      eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    },
  }),
  entry: (jam: Jam, e: Entry): PageMeta => ({
    title: `${e.title} by ${e.teamName} — ${jam.title}`,
    description: clip(e.description),
    path: `/jams/${jam.slug}/entries/${String(e.n)}/`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: e.title,
      description: clip(e.description, 300),
      author: { '@type': 'Organization', name: e.teamName },
      url: e.buildUrl,
      isPartOf: { '@type': 'Event', name: jam.title },
    },
  }),
  board: (jam: Jam): PageMeta => ({
    title: `Ranking of ${jam.title} — KataJam gallery`,
    description: `Final or provisional ranking of the ${String(jam.title)} entries.`,
    path: `/jams/${jam.slug}/leaderboard/`,
    jsonLd: null,
  }),
  search: (): PageMeta => ({
    title: 'Search entries — KataJam gallery',
    description: 'Search the entries of every jam by title, team or description, with filters.',
    path: '/search/',
    jsonLd: null,
  }),
  method: (variant: Variant): PageMeta => ({
    title: `How this variant renders (${variant}) — KataJam gallery`,
    description: `${VARIANTS[variant].strategy} with ${VARIANTS[variant].framework}.`,
    path: '/method/',
    jsonLd: null,
  }),
  notFound: (): PageMeta => ({
    title: 'Page not found — KataJam gallery',
    description: 'This page does not exist.',
    path: '/404/',
    jsonLd: null,
    noindex: true,
  }),
};

/** JSON for a `<script type="application/ld+json">`, safe to inline (no `</script>` breakout). */
export function jsonLdText(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}
