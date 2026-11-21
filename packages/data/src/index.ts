/**
 * The single data source of the five variants (L22 §3). Two implementations of one interface:
 *
 *   - `snapshotSource(gallery)`: an in-memory Gallery, read at build time from data/gallery.json
 *     (seed, committed) or data/scale/gallery.json (10,000 entries, generated) — SSG and islands;
 *   - `apiSource(baseUrl)`: the KataJam OpenAPI at request time (L13's server for SSR and ISR, its
 *     service-worker build for CSR), through a typed openapi-fetch client.
 *
 * Entries are addressed by `n`, their 1-based position in the jam's oldest-first submission list:
 * API ids are random per load, positions are fixed by the seed, so every variant has the same URLs.
 */
import createClient from 'openapi-fetch';
import type { paths } from './schema';

export type Phase =
  'draft' | 'registration' | 'running' | 'submissions_closed' | 'judging' | 'results' | 'archived';

export interface Jam {
  slug: string;
  title: string;
  phase: Phase;
  theme: string | null;
  timeZone: string;
  aiPolicy: 'allowed' | 'disclosed' | 'forbidden';
  criteria: { key: string; name: string; weight: number }[];
  schedule: { startsAt: string; submissionDeadline: string; judgingEndsAt: string };
  createdAt: string;
  /** CS1: an AI usage criterion, rated only on entries that declare AI use. */
  aiUsageCriterion?: { enabled: boolean; weight: number } | null;
  /** CS4: deadline extensions applied, oldest first. */
  extensions?: { extendBy: Record<string, number>; reason: string; at: string }[];
}

export interface Entry {
  jamSlug: string;
  n: number;
  title: string;
  description: string;
  teamName: string;
  aiDeclaration: { used: boolean; tools: string[] };
  coverSvg: string;
  buildUrl: string;
  sourceUrl: string;
  late: boolean;
  version: number;
  updatedAt: string;
}

export interface BoardRow {
  rank: number | null;
  n: number;
  title: string;
  teamName: string;
  score: number | null;
  ratingsCount: number;
}

export interface Board {
  jamSlug: string;
  status: 'provisional' | 'final';
  rows: BoardRow[];
}

export interface Gallery {
  schema: 'katajam-gallery.v1';
  /** Instant the data describes (the seed's final clock), not the time of the dump. */
  asOf: string;
  source: string;
  jams: Jam[];
  entries: Entry[];
  boards: Board[];
}

export interface GallerySource {
  jams(): Promise<Jam[]>;
  jam(slug: string): Promise<Jam | null>;
  entries(slug: string): Promise<Entry[]>;
  entry(slug: string, n: number): Promise<Entry | null>;
  board(slug: string): Promise<Board | null>;
  allEntries(): Promise<Entry[]>;
}

// ------------------------------------------------------------------ search (every variant)

export interface SearchQuery {
  q?: string;
  jam?: string;
  ai?: 'used' | 'not-used';
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Case- and accent-insensitive search on title, team and description, with filters. */
export function search(entries: readonly Entry[], query: SearchQuery, limit = 50): Entry[] {
  const words = fold(query.q ?? '')
    .split(/\s+/)
    .filter(Boolean);
  return entries
    .filter((e) => !query.jam || e.jamSlug === query.jam)
    .filter((e) => !query.ai || e.aiDeclaration.used === (query.ai === 'used'))
    .filter((e) => {
      const text = fold(`${e.title} ${e.teamName} ${e.description}`);
      return words.every((w) => text.includes(w));
    })
    .slice(0, limit);
}

/** Parses `?q=…&jam=…&ai=used` (unknown values are ignored). */
export function parseSearch(params: URLSearchParams): SearchQuery {
  const q = params.get('q')?.slice(0, 100) ?? '';
  const jam = params.get('jam') ?? '';
  const ai = params.get('ai');
  return {
    ...(q ? { q } : {}),
    ...(/^[a-z0-9][a-z0-9-]{2,63}$/.test(jam) ? { jam } : {}),
    ...(ai === 'used' || ai === 'not-used' ? { ai } : {}),
  };
}

/** The compact index the static variants ship for client-side search. */
export interface SearchIndexRow {
  j: string;
  n: number;
  t: string;
  m: string;
  d: string;
  a: 0 | 1;
}

export function searchIndex(entries: readonly Entry[]): SearchIndexRow[] {
  return entries.map((e) => ({
    j: e.jamSlug,
    n: e.n,
    t: e.title,
    m: e.teamName,
    // The full description: search must match the same words as in the API variants (CR-8).
    d: e.description,
    a: e.aiDeclaration.used ? 1 : 0,
  }));
}

export function fromIndex(rows: readonly SearchIndexRow[]): Entry[] {
  return rows.map((r) => ({
    jamSlug: r.j,
    n: r.n,
    title: r.t,
    teamName: r.m,
    description: r.d,
    aiDeclaration: { used: r.a === 1, tools: [] },
    coverSvg: '',
    buildUrl: '',
    sourceUrl: '',
    late: false,
    version: 1,
    updatedAt: '',
  }));
}

// ------------------------------------------------------------------ snapshot source

export function snapshotSource(g: Gallery): GallerySource {
  const byJam = new Map<string, Entry[]>();
  for (const e of g.entries) {
    const list = byJam.get(e.jamSlug) ?? [];
    list.push(e);
    byJam.set(e.jamSlug, list);
  }
  return {
    jams: () => Promise.resolve(g.jams),
    jam: (slug) => Promise.resolve(g.jams.find((j) => j.slug === slug) ?? null),
    entries: (slug) => Promise.resolve(byJam.get(slug) ?? []),
    entry: (slug, n) => Promise.resolve(byJam.get(slug)?.[n - 1] ?? null),
    board: (slug) => Promise.resolve(g.boards.find((b) => b.jamSlug === slug) ?? null),
    allEntries: () => Promise.resolve(g.entries),
  };
}

// ------------------------------------------------------------------ API source

interface ApiSubmission {
  id: string;
  jamSlug: string;
  teamName: string;
  title: string;
  description: string;
  buildUrl: string;
  sourceUrl: string;
  aiDeclaration: { used: boolean; tools: string[] };
  version: number;
  late: boolean;
  coverSvg: string;
  updatedAt: string;
}

interface ApiBoard {
  jamSlug: string;
  status: 'provisional' | 'final';
  entries: {
    submissionId: string;
    teamName: string;
    ratingsCount: number;
    rank?: number | null;
    score?: number | null;
  }[];
}

const toJam = (j: Jam): Jam => ({
  slug: j.slug,
  title: j.title,
  phase: j.phase,
  theme: j.theme,
  timeZone: j.timeZone,
  aiPolicy: j.aiPolicy,
  criteria: j.criteria,
  schedule: j.schedule,
  createdAt: j.createdAt,
  aiUsageCriterion: j.aiUsageCriterion ?? null,
  extensions: (j.extensions ?? []).map((x) => ({ extendBy: { ...x.extendBy }, reason: x.reason, at: x.at })),
});

/** Links from data are shown only if they are https (security review SR-2). */
export function httpsOnly(url: string): string {
  try {
    return new URL(url).protocol === 'https:' ? url : '';
  } catch {
    return '';
  }
}

/** An entry position from a URL segment: digits only, no leading zero (code review CR-13). */
export function parseN(segment: string | undefined): number | null {
  return segment && /^[1-9]\d{0,5}$/.test(segment) ? Number(segment) : null;
}

const toEntry = (s: ApiSubmission, n: number): Entry => ({
  jamSlug: s.jamSlug,
  n,
  title: s.title,
  description: s.description,
  teamName: s.teamName,
  aiDeclaration: { used: s.aiDeclaration.used, tools: s.aiDeclaration.tools },
  coverSvg: s.coverSvg,
  buildUrl: httpsOnly(s.buildUrl),
  sourceUrl: httpsOnly(s.sourceUrl),
  late: s.late,
  version: s.version,
  updatedAt: s.updatedAt,
});

/** A source backed by the KataJam API. */
export function apiSource(baseUrl: string, opts: { fetch?: typeof fetch } = {}): GallerySource {
  const client = createClient<paths>({
    baseUrl: baseUrl.replace(/\/$/, ''),
    ...(opts.fetch ? { fetch: opts.fetch } : {}),
  });

  async function allSubs(slug: string): Promise<ApiSubmission[]> {
    const out: ApiSubmission[] = [];
    let cursor: string | undefined;
    for (let page = 0; page < 200; page++) {
      const { data, response } = await client.GET('/api/v1/jams/{slug}/submissions', {
        params: { path: { slug }, query: { limit: 100, ...(cursor ? { cursor } : {}) } },
      });
      if (response.status === 404) return [];
      if (!data) throw new Error(`submissions of ${slug}: HTTP ${String(response.status)}`);
      const pageData = data as unknown as { data: ApiSubmission[]; nextCursor: string | null };
      out.push(...pageData.data);
      if (!pageData.nextCursor) break;
      cursor = pageData.nextCursor;
    }
    return out;
  }

  const source: GallerySource = {
    async jams() {
      const out: Jam[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 50; page++) {
        const { data, response } = await client.GET('/api/v1/jams', {
          params: { query: { limit: 100, ...(cursor ? { cursor } : {}) } },
        });
        if (!data) throw new Error(`jams: HTTP ${String(response.status)}`);
        const p = data as unknown as { data: Jam[]; nextCursor: string | null };
        out.push(...p.data.map(toJam));
        if (!p.nextCursor) break;
        cursor = p.nextCursor;
      }
      return out;
    },
    async jam(slug) {
      const { data, response } = await client.GET('/api/v1/jams/{slug}', {
        params: { path: { slug } },
      });
      if (response.status === 404) return null;
      if (!data) throw new Error(`jam ${slug}: HTTP ${String(response.status)}`);
      return toJam(data);
    },
    async entries(slug) {
      return (await allSubs(slug)).map((s, i) => toEntry(s, i + 1));
    },
    async entry(slug, n) {
      if (!Number.isInteger(n) || n < 1) return null;
      return (await source.entries(slug))[n - 1] ?? null;
    },
    async board(slug) {
      const subs = await allSubs(slug);
      const { data, response } = await client.GET('/api/v1/jams/{slug}/leaderboard', {
        params: { path: { slug } },
      });
      if (response.status === 404) return null;
      // Any other failure is an error, not "no board": a 404 would be cached by ISR and the dump
      // would drop the page (code review CR-7).
      if (!data) throw new Error(`leaderboard of ${slug}: HTTP ${String(response.status)}`);
      const b = data as unknown as ApiBoard;
      const pos = new Map(subs.map((s, i) => [s.id, { n: i + 1, title: s.title }]));
      return {
        jamSlug: slug,
        status: b.status,
        rows: b.entries.map((e) => ({
          rank: e.rank ?? null,
          n: pos.get(e.submissionId)?.n ?? 0,
          title: pos.get(e.submissionId)?.title ?? '',
          teamName: e.teamName,
          score: e.score ?? null,
          ratingsCount: e.ratingsCount,
        })),
      };
    },
    async allEntries() {
      const jams = await source.jams();
      const lists = await Promise.all(jams.map((j) => source.entries(j.slug)));
      return lists.flat();
    },
  };
  return source;
}

/** A whole Gallery from any source (the dump and the scale check use it). */
export async function collect(src: GallerySource, asOf: string, label: string): Promise<Gallery> {
  const jams = await src.jams();
  const entries: Entry[] = [];
  const boards: Board[] = [];
  for (const j of jams) {
    entries.push(...(await src.entries(j.slug)));
    const b = await src.board(j.slug);
    if (b) boards.push(b);
  }
  return { schema: 'katajam-gallery.v1', asOf, source: label, jams, entries, boards };
}

/** Jams for the home page: results first, then the most advanced phases, then newest. */
export function featured(jams: readonly Jam[]): Jam[] {
  const order: Phase[] = ['results', 'judging', 'submissions_closed', 'running', 'registration'];
  return jams
    .filter((j) => order.includes(j.phase))
    .sort(
      (a, b) =>
        order.indexOf(a.phase) - order.indexOf(b.phase) || b.createdAt.localeCompare(a.createdAt),
    );
}
