import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { meta as pageMeta } from '@gallery/routes';
import { JamView } from '@gallery/ui';
import { api, head, notFound, Shell } from '../lib';

export async function loader({ params }: LoaderFunctionArgs) {
  const src = api();
  const slug = params.slug ?? '';
  const [jam, entries] = await Promise.all([src.jam(slug), src.entries(slug)]);
  if (!jam) throw notFound();
  return { jam, entries };
}

export const meta = ({ loaderData }: { loaderData?: Awaited<ReturnType<typeof loader>> }) =>
  head(loaderData ? pageMeta.jam(loaderData.jam, loaderData.entries.length) : null);

export default function Page() {
  const { jam, entries } = useLoaderData<typeof loader>();
  return (
    <Shell>
      <JamView jam={jam} entries={entries} />
    </Shell>
  );
}
