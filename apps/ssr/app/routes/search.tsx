import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { parseSearch, search } from '@gallery/data';
import { meta as pageMeta } from '@gallery/routes';
import { SearchView } from '@gallery/ui';
import { api, head, Shell } from '../lib';

export async function loader({ request }: LoaderFunctionArgs) {
  const src = api();
  const query = parseSearch(new URL(request.url).searchParams);
  const active = Boolean(query.q ?? query.jam ?? query.ai);
  // The contract has no search endpoint: the server lists the entries and filters them.
  const [jams, results] = await Promise.all([
    src.jams(),
    active ? src.allEntries().then((all) => search(all, query)) : Promise.resolve(null),
  ]);
  return { query, jams, results };
}

export const meta = () => head(pageMeta.search());

export default function Page() {
  const { query, jams, results } = useLoaderData<typeof loader>();
  return (
    <Shell>
      <SearchView key={JSON.stringify(query)} query={query} jams={jams} results={results} />
    </Shell>
  );
}
