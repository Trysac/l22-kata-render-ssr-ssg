/**
 * The gallery's design, shared by the five variants (L22 §3): React components that render the
 * same markup on a server, at build time or in the browser, styled by gallery.css and the tokens.
 * No data fetching here: every component receives what it shows.
 *
 * Links go through `LinkContext` (a plain <a> by default) so router-based variants can plug in
 * their client-side link without changing the markup.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  fromIndex,
  parseSearch,
  search,
  type Board,
  type Entry,
  type Jam,
  type SearchIndexRow,
  type SearchQuery,
} from '@gallery/data';
import { paths, VARIANTS, type Paths, type Variant } from '@gallery/routes';

// ------------------------------------------------------------------ context

export type LinkComponent = (props: {
  href: string;
  className?: string;
  children: ReactNode;
}) => ReactNode;

const PlainLink: LinkComponent = ({ href, className, children }) => (
  <a href={href} className={className}>
    {children}
  </a>
);

export interface GalleryContext {
  variant: Variant;
  paths: Paths;
  Link: LinkComponent;
}

const Ctx = createContext<GalleryContext>({ variant: 'ssg', paths: paths('/'), Link: PlainLink });

export function GalleryProvider({
  variant,
  base,
  Link,
  children,
}: {
  variant: Variant;
  base: string;
  Link?: LinkComponent;
  children: ReactNode;
}) {
  return (
    <Ctx.Provider value={{ variant, paths: paths(base), Link: Link ?? PlainLink }}>
      {children}
    </Ctx.Provider>
  );
}

export const useGallery = () => useContext(Ctx);

// ------------------------------------------------------------------ helpers

const PHASE: Record<Jam['phase'], string> = {
  draft: 'Draft',
  registration: 'Registration open',
  running: 'Running',
  submissions_closed: 'Submissions closed',
  judging: 'Judging',
  results: 'Results',
  archived: 'Archived',
};

export const phaseLabel = (p: Jam['phase']) => PHASE[p];

/** A cover as an image: the SVG never becomes part of the page's DOM, so it cannot run anything. */
export const coverSrc = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export function formatDateTime(iso: string): string {
  return `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(iso))} UTC`;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(iso),
  );
}

// ------------------------------------------------------------------ layout

export function Layout({
  generatedAt,
  renderedAt,
  children,
}: {
  /** What the data describes (the seed's clock). */
  generatedAt: string;
  /** When this HTML was produced: build, request, regeneration or browser render. */
  renderedAt?: string;
  children: ReactNode;
}) {
  const { variant, paths: p, Link } = useGallery();
  return (
    <div className="g-page">
      <a className="g-skip" href="#main">
        Skip to content
      </a>
      <header className="g-header">
        <div className="g-container g-header-row">
          <Link href={p.home()} className="g-brand">
            KataJam gallery
          </Link>
          <nav aria-label="Main">
            <ul className="g-nav">
              <li>
                <Link href={p.home()}>Jams</Link>
              </li>
              <li>
                <Link href={p.search()}>Search</Link>
              </li>
              <li>
                <Link href={p.method()}>Method</Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main id="main" className="g-container g-main">
        {children}
      </main>
      <footer className="g-footer">
        <div className="g-container">
          <p>
            Variant <strong>{variant}</strong>: {VARIANTS[variant].strategy} (
            {VARIANTS[variant].framework}). Data as of {formatDate(generatedAt)}.
            {renderedAt ? ` Page generated ${formatDateTime(renderedAt)}.` : ''}{' '}
            <Link href={p.method()}>How this page was made, and its measurements</Link>.
          </p>
        </div>
      </footer>
    </div>
  );
}

// ------------------------------------------------------------------ pages

export function Home({ jams, counts }: { jams: readonly Jam[]; counts: Record<string, number> }) {
  const { paths: p, Link } = useGallery();
  return (
    <>
      <h1>Game jams</h1>
      <p className="g-lead">Entries and rankings from the KataJam community jams.</p>
      <ul className="g-grid g-jams">
        {jams.map((j) => (
          <li key={j.slug} className="g-card">
            <h2 className="g-card-title">
              <Link href={p.jam(j.slug)}>{j.title}</Link>
            </h2>
            <p>
              <span className={`g-badge g-phase-${j.phase}`}>{phaseLabel(j.phase)}</span>{' '}
              {String(counts[j.slug] ?? 0)} entries
            </p>
            <p className="g-muted">Theme: {j.theme ?? 'revealed when the jam starts'}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

export function EntryCard({ entry }: { entry: Entry }) {
  const { paths: p, Link } = useGallery();
  return (
    <li className="g-card g-entry-card">
      <img
        className="g-cover"
        src={coverSrc(entry.coverSvg)}
        alt=""
        width={120}
        height={120}
        loading="lazy"
        decoding="async"
      />
      <div>
        <h3 className="g-card-title">
          <Link href={p.entry(entry.jamSlug, entry.n)}>{entry.title}</Link>
        </h3>
        <p className="g-muted">{entry.teamName}</p>
        {entry.aiDeclaration.used ? <span className="g-badge">AI used</span> : null}
      </div>
    </li>
  );
}

export function JamView({ jam, entries }: { jam: Jam; entries: readonly Entry[] }) {
  const { paths: p, Link } = useGallery();
  return (
    <>
      <p className="g-crumbs">
        <Link href={p.home()}>Jams</Link> / {jam.title}
      </p>
      <h1>{jam.title}</h1>
      <p>
        <span className={`g-badge g-phase-${jam.phase}`}>{phaseLabel(jam.phase)}</span>
      </p>
      <dl className="g-dl">
        <dt>Theme</dt>
        <dd>{jam.theme ?? 'Revealed when the jam starts'}</dd>
        <dt>Dates</dt>
        <dd>
          {formatDate(jam.schedule.startsAt)} to {formatDate(jam.schedule.judgingEndsAt)}
        </dd>
        <dt>Submission deadline</dt>
        <dd>{formatDate(jam.schedule.submissionDeadline)}</dd>
        {jam.extensions?.length ? (
          <>
            <dt>Extensions</dt>
            <dd>
              {jam.extensions
                .map(
                  (x) =>
                    `+${Object.entries(x.extendBy)
                      .map(([k, n]) => `${String(n)} ${k}`)
                      .join(' ')}: ${x.reason}`,
                )
                .join('; ')}
            </dd>
          </>
        ) : null}
        <dt>AI policy</dt>
        <dd>{jam.aiPolicy}</dd>
        <dt>Criteria</dt>
        <dd>
          {jam.criteria.map((c) => `${c.name} ×${String(c.weight)}`).join(', ')}
          {jam.aiUsageCriterion?.enabled ? ' (AI usage is rated only on entries that used AI)' : ''}
        </dd>
      </dl>
      <p>
        <Link href={p.board(jam.slug)}>Ranking</Link> ·{' '}
        <Link href={p.search({ jam: jam.slug })}>Search this jam</Link>
      </p>
      <h2>Entries ({String(entries.length)})</h2>
      <ul className="g-grid g-entries">
        {entries.map((e) => (
          <EntryCard key={e.n} entry={e} />
        ))}
      </ul>
    </>
  );
}

export function EntryView({
  jam,
  entry,
  canonical,
  like,
}: {
  jam: Jam;
  entry: Entry;
  canonical: string;
  /** The "like" control: an island in the interactive variants, nothing in pure SSG. */
  like?: ReactNode;
}) {
  const { paths: p, Link } = useGallery();
  return (
    <article className="g-entry">
      <p className="g-crumbs">
        <Link href={p.home()}>Jams</Link> / <Link href={p.jam(jam.slug)}>{jam.title}</Link> /{' '}
        {entry.title}
      </p>
      <h1>{entry.title}</h1>
      <p className="g-muted">by {entry.teamName}</p>
      <img
        className="g-cover-large"
        src={coverSrc(entry.coverSvg)}
        alt={`Cover of ${entry.title}`}
        width={320}
        height={320}
      />
      <p>{entry.description}</p>
      <dl className="g-dl">
        <dt>AI declaration</dt>
        <dd>
          {entry.aiDeclaration.used
            ? `AI used: ${entry.aiDeclaration.tools.join(', ') || 'tools not listed'}`
            : 'No AI used'}
        </dd>
        {jam.aiUsageCriterion?.enabled ? (
          <>
            <dt>AI usage criterion</dt>
            <dd>
              {entry.aiDeclaration.used
                ? `Rated (×${String(jam.aiUsageCriterion.weight)})`
                : 'Not rated: no AI declared'}
            </dd>
          </>
        ) : null}
        <dt>Version</dt>
        <dd>
          {String(entry.version)}
          {entry.late ? ' (late)' : ''}
        </dd>
        <dt>Share</dt>
        <dd>
          <code className="g-share">{canonical}</code>
        </dd>
      </dl>
      <p className="g-actions">
        {entry.buildUrl ? (
          <a href={entry.buildUrl} rel="nofollow noopener">
            Play the build
          </a>
        ) : null}
        {entry.sourceUrl ? (
          <a href={entry.sourceUrl} rel="nofollow noopener">
            Source code
          </a>
        ) : null}
        {like}
      </p>
    </article>
  );
}

export function BoardView({ jam, board }: { jam: Jam; board: Board }) {
  const { paths: p, Link } = useGallery();
  const final = board.status === 'final';
  return (
    <>
      <p className="g-crumbs">
        <Link href={p.home()}>Jams</Link> / <Link href={p.jam(jam.slug)}>{jam.title}</Link> /
        Ranking
      </p>
      <h1>Ranking of {jam.title}</h1>
      <table className="g-table">
        <caption>
          {final
            ? 'Final ranking.'
            : 'Provisional: scores stay hidden until the results are published.'}
        </caption>
        <thead>
          <tr>
            <th scope="col">Rank</th>
            <th scope="col">Entry</th>
            <th scope="col">Team</th>
            <th scope="col">Score</th>
            <th scope="col">Ratings</th>
          </tr>
        </thead>
        <tbody>
          {board.rows.map((r) => (
            <tr key={`${String(r.n)}-${r.teamName}`}>
              <td>{r.rank ?? '—'}</td>
              <td>{r.n ? <Link href={p.entry(jam.slug, r.n)}>{r.title}</Link> : r.title}</td>
              <td>{r.teamName}</td>
              <td>{r.score === null ? (final ? 'Not ranked' : 'Hidden') : r.score.toFixed(2)}</td>
              <td>{r.ratingsCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** Streaming fallback of the ranking: the heading first, the table when its data arrives. */
export function Loading({ jam }: { jam: Jam }) {
  const { paths: p, Link } = useGallery();
  return (
    <>
      <p className="g-crumbs">
        <Link href={p.home()}>Jams</Link> / <Link href={p.jam(jam.slug)}>{jam.title}</Link> /
        Ranking
      </p>
      <h1>Ranking of {jam.title}</h1>
      <p role="status" className="g-muted">
        Loading the ranking…
      </p>
    </>
  );
}

export function SearchView({
  query,
  jams,
  results,
  status,
}: {
  query: SearchQuery;
  jams: readonly Jam[];
  results: readonly Entry[] | null;
  status?: string;
}) {
  const { paths: p, Link } = useGallery();
  return (
    <>
      <h1>Search entries</h1>
      <form className="g-search" role="search" method="get" action={p.search()}>
        <label>
          Words
          <input type="search" name="q" defaultValue={query.q ?? ''} maxLength={100} />
        </label>
        <label>
          Jam
          <select name="jam" defaultValue={query.jam ?? ''}>
            <option value="">Any jam</option>
            {jams.map((j) => (
              <option key={j.slug} value={j.slug}>
                {j.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          AI
          <select name="ai" defaultValue={query.ai ?? ''}>
            <option value="">Any</option>
            <option value="used">AI used</option>
            <option value="not-used">No AI</option>
          </select>
        </label>
        <button type="submit">Search</button>
      </form>
      <p role="status" className="g-muted">
        {status ?? (results ? `${String(results.length)} entries found.` : '')}
      </p>
      {results ? (
        <ul className="g-results">
          {results.map((e) => (
            <li key={`${e.jamSlug}-${String(e.n)}`}>
              <Link href={p.entry(e.jamSlug, e.n)}>{e.title}</Link>{' '}
              <span className="g-muted">
                by {e.teamName} · {jams.find((j) => j.slug === e.jamSlug)?.title ?? e.jamSlug}
              </span>
              {e.aiDeclaration.used ? <span className="g-badge">AI used</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

export function MethodView({ details }: { details: readonly [string, string][] }) {
  const { variant } = useGallery();
  return (
    <>
      <h1>How this variant renders</h1>
      <p className="g-lead">
        {VARIANTS[variant].strategy}, built with {VARIANTS[variant].framework}.
      </p>
      <dl className="g-dl">
        {details.map(([k, v]) => (
          <div key={k} className="g-dl-row">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div className="g-dl-row">
          <dt>Measurements</dt>
          <dd>
            evidence/comparison.json and metrics/kata-metrics.{variant}.json in the kata repository
            (vitals, kilobytes, freshness, server cost, build time).
          </dd>
        </div>
      </dl>
    </>
  );
}

export function NotFoundView() {
  const { paths: p, Link } = useGallery();
  return (
    <>
      <h1>Page not found</h1>
      <p>
        <Link href={p.home()}>Back to the jams</Link>
      </p>
    </>
  );
}

// ------------------------------------------------------------------ client components (islands)

/**
 * "Like" for the demo: stored in this browser only (localStorage), never sent anywhere; the page
 * says so (L22 §4). Renders a disabled button on the server, enabled once hydrated.
 */
export function LikeButton({ id }: { id: string }) {
  const key = `gallery-like:${id}`;
  const [liked, setLiked] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser-only state after hydration
      setLiked(localStorage.getItem(key) === '1');
    } catch {
      setLiked(false);
    }
  }, [key]);
  return (
    <button
      type="button"
      className="g-like"
      aria-pressed={liked ?? false}
      disabled={liked === null}
      title="Saved in this browser only"
      onClick={() => {
        const next = !liked;
        setLiked(next);
        try {
          if (next) localStorage.setItem(key, '1');
          else localStorage.removeItem(key);
        } catch {
          /* storage unavailable: the like lives until reload */
        }
      }}
    >
      {liked ? '♥ Liked' : '♡ Like'}
    </button>
  );
}

/** Client-side search over the static index (SSG and islands, L22 §3). */
export function SearchApp({
  jams,
  indexUrl,
  variant,
  base,
}: {
  jams: readonly Jam[];
  indexUrl: string;
  /** An island hydrates on its own, outside the page's provider: it brings its own. */
  variant: Variant;
  base: string;
}) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The query is read after hydration: the server rendered without it, and reading location in
  // the initial state made the first client render differ (hydration mismatch, code review CR-5).
  const [query, setQuery] = useState<SearchQuery>({});
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state after hydration
    setQuery(parseSearch(new URLSearchParams(location.search)));
  }, []);
  useEffect(() => {
    fetch(indexUrl)
      .then((r) =>
        r.ok
          ? (r.json() as Promise<SearchIndexRow[]>)
          : Promise.reject(new Error(String(r.status))),
      )
      .then((rows) => {
        setEntries(fromIndex(rows));
      })
      .catch(() => {
        setError('The search index could not be loaded.');
      });
  }, [indexUrl]);
  const active = Boolean(query.q ?? query.jam ?? query.ai);
  return (
    <GalleryProvider variant={variant} base={base}>
      <SearchView
        query={query}
        jams={jams}
        results={entries && active ? search(entries, query) : null}
        {...(error
          ? { status: error }
          : entries
            ? {}
            : { status: active ? 'Loading the index…' : '' })}
      />
    </GalleryProvider>
  );
}
