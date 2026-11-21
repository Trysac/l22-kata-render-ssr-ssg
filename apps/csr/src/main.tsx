/**
 * CSR variant (L22 §2): a Vite SPA with React Router 8 in library mode. The HTML is an empty shell;
 * every page is fetched from the KataJam API and rendered in the browser. The API is L13's core in
 * a service worker under /csr/ (no server), the same build the micro-frontends kata uses.
 */
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createBrowserRouter,
  Link as RouterLink,
  Outlet,
  RouterProvider,
  useLoaderData,
  useLocation,
  useRouteError,
  type LoaderFunctionArgs,
} from 'react-router';
import '@gallery/ui/gallery.css';
import {
  apiSource,
  featured,
  parseN,
  parseSearch,
  search,
  type Board,
  type Entry,
  type Jam,
} from '@gallery/data';
import { meta, type PageMeta } from '@gallery/routes';
import {
  BoardView,
  EntryView,
  GalleryProvider,
  Home,
  JamView,
  Layout,
  LikeButton,
  MethodView,
  NotFoundView,
  SearchView,
  type LinkComponent,
} from '@gallery/ui';

const BASE = import.meta.env.BASE_URL; // '/csr/'
/**
 * Where the API lives (one source, two builds): 'sw' for the public demo (L13's core in a service
 * worker, with its reduced demo seed: the full seed takes ~50 s to load in a browser, devlog E006);
 * 'http' for tests and measurements (L13's server behind a same-origin proxy, like SSR and ISR).
 */
const MODE = import.meta.env.VITE_CSR_API === 'http' ? 'http' : 'sw';
const AS_OF = '2027-03-20T12:00:00Z';
/** The site's public origin (canonical and share URLs), the same in every variant. */
const SITE = import.meta.env.VITE_SITE_URL ?? 'https://render.example.com';
const api = apiSource(`${location.origin}${BASE.replace(/\/$/, '')}`);

/** Router links: the gallery's hrefs carry the base, React Router wants paths without it. */
const Link: LinkComponent = ({ href, className, children }) => (
  <RouterLink
    to={href.startsWith(BASE) ? `/${href.slice(BASE.length)}` : href}
    className={className}
  >
    {children}
  </RouterLink>
);

class NotFound extends Error {}

// ------------------------------------------------------------------ head (client-side only)

function setHead(m: PageMeta) {
  document.title = m.title;
  const set = (sel: string, attr: string, value: string) => {
    let el = document.head.querySelector<HTMLElement>(sel);
    if (!el) {
      el = document.createElement(sel.startsWith('link') ? 'link' : 'meta');
      const [, key, val] = /\[(\w+)="([^"]+)"\]/.exec(sel) ?? [];
      if (key && val) el.setAttribute(key, val);
      document.head.append(el);
    }
    el.setAttribute(attr, value);
  };
  set('meta[name="description"]', 'content', m.description);
  // Not-found pages: noindex and no canonical, like the other variants (code review CR-12).
  document.head.querySelector('meta[name="robots"]')?.remove();
  if (m.noindex) {
    document.head.querySelector('link[rel="canonical"]')?.remove();
    set('meta[name="robots"]', 'content', 'noindex');
    return;
  }
  set(
    'link[rel="canonical"]',
    'href',
    new URL(`${BASE.replace(/\/$/, '')}${m.path}`, SITE).toString(),
  );
}

// ------------------------------------------------------------------ loaders

async function homeLoader() {
  const jams = featured(await api.jams());
  const lists = await Promise.all(jams.map((j) => api.entries(j.slug)));
  const counts = Object.fromEntries(jams.map((j, i) => [j.slug, lists[i]?.length ?? 0]));
  return { jams, counts };
}

async function jamLoader({ params }: LoaderFunctionArgs) {
  const slug = params.slug ?? '';
  const [jam, entries] = await Promise.all([api.jam(slug), api.entries(slug)]);
  if (!jam) throw new NotFound();
  return { jam, entries };
}

async function entryLoader({ params }: LoaderFunctionArgs) {
  const slug = params.slug ?? '';
  const [jam, entry] = await Promise.all([api.jam(slug), api.entry(slug, parseN(params.n) ?? 0)]);
  if (!jam || !entry) throw new NotFound();
  return { jam, entry };
}

async function boardLoader({ params }: LoaderFunctionArgs) {
  const slug = params.slug ?? '';
  const [jam, board] = await Promise.all([api.jam(slug), api.board(slug)]);
  if (!jam || !board) throw new NotFound();
  return { jam, board };
}

async function searchLoader({ request }: LoaderFunctionArgs) {
  const query = parseSearch(new URL(request.url).searchParams);
  const jams = await api.jams();
  const active = Boolean(query.q ?? query.jam ?? query.ai);
  // The contract has no search endpoint: the client lists the entries and filters them.
  const results = active ? search(await api.allEntries(), query) : null;
  return { query, jams, results };
}

// ------------------------------------------------------------------ pages

function HomePage() {
  const { jams, counts } = useLoaderData<typeof homeLoader>();
  useEffect(() => setHead(meta.home(jams)), [jams]);
  return <Home jams={jams} counts={counts} />;
}

function JamPage() {
  const { jam, entries } = useLoaderData<{ jam: Jam; entries: Entry[] }>();
  useEffect(() => setHead(meta.jam(jam, entries.length)), [jam, entries]);
  return <JamView jam={jam} entries={entries} />;
}

function EntryPage() {
  const { jam, entry } = useLoaderData<{ jam: Jam; entry: Entry }>();
  const m = meta.entry(jam, entry);
  useEffect(() => setHead(m), [m]);
  const canonical = new URL(`${BASE.replace(/\/$/, '')}${m.path}`, SITE).toString();
  return (
    <EntryView
      jam={jam}
      entry={entry}
      canonical={canonical}
      like={<LikeButton id={`${entry.jamSlug}/${String(entry.n)}`} />}
    />
  );
}

function BoardPage() {
  const { jam, board } = useLoaderData<{ jam: Jam; board: Board }>();
  useEffect(() => setHead(meta.board(jam)), [jam]);
  return <BoardView jam={jam} board={board} />;
}

function SearchPage() {
  const { query, jams, results } = useLoaderData<typeof searchLoader>();
  useEffect(() => setHead(meta.search()), []);
  return <SearchView key={JSON.stringify(query)} query={query} jams={jams} results={results} />;
}

const DETAILS: [string, string][] = [
  [
    'When the HTML is made',
    'In your browser, on every visit: the server sends an empty page and JavaScript.',
  ],
  [
    'Data',
    MODE === 'sw'
      ? 'The KataJam API, answered by the L13 core in a service worker in this tab, with its smaller demo seed (other variants show the full seed).'
      : 'The KataJam API (L13 server), called from the browser.',
  ],
  ['JavaScript sent', 'React, React Router and the app, for every page.'],
  ['Freshness', 'Immediate: every navigation reads the API.'],
  ['Search', 'The browser lists the entries from the API and filters them.'],
  ['Likes', 'Stored in this browser only (localStorage), never sent.'],
];

function MethodPage() {
  useEffect(() => setHead(meta.method('csr')), []);
  return <MethodView details={DETAILS} />;
}

function ErrorPage() {
  const error = useRouteError();
  useEffect(() => setHead(meta.notFound()), []);
  if (error instanceof NotFound || !(error instanceof Error)) return <NotFoundView />;
  return <p role="alert">The gallery could not load: {error.message}</p>;
}

function Root() {
  const { pathname } = useLocation();
  const [renderedAt] = useState(() => new Date().toISOString());
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <GalleryProvider variant="csr" base={BASE} Link={Link}>
      <Layout generatedAt={AS_OF} renderedAt={renderedAt}>
        <Outlet />
      </Layout>
    </GalleryProvider>
  );
}

// Created after the core controls the page: a data router starts the first loader as soon as it
// exists, and that request must reach the service worker (devlog E004).
const makeRouter = () =>
  createBrowserRouter(
    [
      {
        element: <Root />,
        children: [
          {
            errorElement: <ErrorPage />,
            children: [
              { path: '/', element: <HomePage />, loader: homeLoader },
              { path: '/jams/:slug/', element: <JamPage />, loader: jamLoader },
              { path: '/jams/:slug/entries/:n/', element: <EntryPage />, loader: entryLoader },
              { path: '/jams/:slug/leaderboard/', element: <BoardPage />, loader: boardLoader },
              { path: '/search/', element: <SearchPage />, loader: searchLoader },
              { path: '/method/', element: <MethodPage /> },
              {
                path: '*',
                element: <NotFoundView />,
                loader: () => {
                  setHead(meta.notFound());
                  return null;
                },
              },
            ],
          },
        ],
      },
    ],
    { basename: BASE.replace(/\/$/, '') },
  );

// ------------------------------------------------------------------ start: core, then the router

const RELOADED = 'gallery-core-reloaded';

async function startCore(): Promise<void> {
  if (!('serviceWorker' in navigator)) throw new Error('This browser has no service workers.');
  const sw = navigator.serviceWorker;
  // Listen before registering: the claim can land between `ready` and a later listener, and a
  // missed controllerchange would cost the 4 s fallback reload on every cold visit (devlog E005).
  const state = { claimed: sw.controller !== null };
  // A function, not a narrowed variable: both values change while we await.
  const controlled = () => state.claimed || sw.controller !== null;
  const claim = new Promise<void>((resolve) => {
    sw.addEventListener(
      'controllerchange',
      () => {
        state.claimed = true;
        resolve();
      },
      { once: true },
    );
  });
  await sw.register(`${BASE}sw.js`, { scope: BASE, updateViaCache: 'none' });
  await sw.ready;
  if (!controlled()) {
    // After a hard reload an active worker never claims the page: reload once (L21 devlog E017).
    await Promise.race([claim, new Promise((r) => setTimeout(r, 4000))]);
    if (!controlled()) {
      if (sessionStorage.getItem(RELOADED) === '1')
        throw new Error('the demo backend could not take control of this page; reload it');
      sessionStorage.setItem(RELOADED, '1');
      location.reload();
      await new Promise(() => undefined);
    }
  }
  sessionStorage.removeItem(RELOADED);
}

const root = createRoot(document.getElementById('root') as HTMLElement);
(MODE === 'sw' ? startCore() : Promise.resolve())
  .then(() => {
    root.render(
      <StrictMode>
        <RouterProvider router={makeRouter()} />
      </StrictMode>,
    );
  })
  .catch((err: unknown) => {
    root.render(
      <p role="alert">
        The gallery could not start: {err instanceof Error ? err.message : String(err)}
      </p>,
    );
  });
