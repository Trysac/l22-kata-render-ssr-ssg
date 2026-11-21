import { parseSearch, search } from '@gallery/data';
import { meta } from '@gallery/routes';
import { AS_OF, api, metadataOf } from '../lib';
import { SearchView, Shell } from '../ui';

// Search depends on the query string: rendered per request, not cached (L22 §3).
export const dynamic = 'force-dynamic';

export const metadata = metadataOf(meta.search());

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') params.set(k, v);
  const query = parseSearch(params);
  const src = api();
  const active = Boolean(query.q ?? query.jam ?? query.ai);
  const [jams, results] = await Promise.all([
    src.jams(),
    active ? src.allEntries().then((all) => search(all, query)) : Promise.resolve(null),
  ]);
  return (
    <Shell asOf={AS_OF} renderedAt={new Date().toISOString()}>
      <SearchView key={JSON.stringify(query)} query={query} jams={jams} results={results} />
    </Shell>
  );
}
