import { useLoaderData } from 'react-router';
import { featured } from '@gallery/data';
import { meta as pageMeta } from '@gallery/routes';
import { Home } from '@gallery/ui';
import { api, head, Shell } from '../lib';

export async function loader() {
  const src = api();
  const jams = featured(await src.jams());
  const lists = await Promise.all(jams.map((j) => src.entries(j.slug)));
  return { jams, counts: Object.fromEntries(jams.map((j, i) => [j.slug, lists[i]?.length ?? 0])) };
}

export const meta = ({ loaderData }: { loaderData?: Awaited<ReturnType<typeof loader>> }) =>
  head(loaderData ? pageMeta.home(loaderData.jams) : null);

export default function Page() {
  const { jams, counts } = useLoaderData<typeof loader>();
  return (
    <Shell>
      <Home jams={jams} counts={counts} />
    </Shell>
  );
}
