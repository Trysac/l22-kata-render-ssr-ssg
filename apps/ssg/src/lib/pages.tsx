/**
 * One React tree per Astro page (context does not cross Astro slots): provider + layout + view.
 * Islands arrive through named slots (`like`, `children`) as already-rendered HTML.
 */
import type { ReactNode } from 'react';
import type { Board, Entry, Jam } from '@gallery/data';
import {
  BoardView,
  EntryView,
  GalleryProvider,
  Home,
  JamView,
  Layout,
  MethodView,
  NotFoundView,
  SearchView,
} from '@gallery/ui';
import { BUILT_AT } from './data';

interface Common {
  variant: 'ssg' | 'islands';
  base: string;
  asOf: string;
}

const Shell = ({ variant, base, asOf, children }: Common & { children: ReactNode }) => (
  <GalleryProvider variant={variant} base={base}>
    <Layout generatedAt={asOf} renderedAt={BUILT_AT}>
      {children}
    </Layout>
  </GalleryProvider>
);

export const HomePage = (p: Common & { jams: Jam[]; counts: Record<string, number> }) => (
  <Shell {...p}>
    <Home jams={p.jams} counts={p.counts} />
  </Shell>
);

export const JamPage = (p: Common & { jam: Jam; entries: Entry[] }) => (
  <Shell {...p}>
    <JamView jam={p.jam} entries={p.entries} />
  </Shell>
);

export const EntryPage = (
  p: Common & { jam: Jam; entry: Entry; canonical: string; like?: ReactNode },
) => (
  <Shell {...p}>
    <EntryView jam={p.jam} entry={p.entry} canonical={p.canonical} like={p.like} />
  </Shell>
);

export const BoardPage = (p: Common & { jam: Jam; board: Board }) => (
  <Shell {...p}>
    <BoardView jam={p.jam} board={p.board} />
  </Shell>
);

/** The form renders on the server; results come from the client (script or island). */
export const SearchPage = (p: Common & { jams: Jam[]; children?: ReactNode }) => (
  <Shell {...p}>
    {/* SSG: the form and an empty result list, filled by the search script. Rendered here, not
        through a slot: a slot sits outside this React tree and would lose the base path. */}
    {p.children ?? <SearchView query={{}} jams={p.jams} results={[]} status="" />}
  </Shell>
);

export const MethodPage = (p: Common & { details: [string, string][] }) => (
  <Shell {...p}>
    <MethodView details={p.details} />
  </Shell>
);

export const NotFoundPage = (p: Common) => (
  <Shell {...p}>
    <NotFoundView />
  </Shell>
);
