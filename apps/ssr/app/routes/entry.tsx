import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { parseN } from '@gallery/data';
import { meta as pageMeta } from '@gallery/routes';
import { EntryView, LikeButton } from '@gallery/ui';
import { api, canonicalOf, head, notFound, Shell } from '../lib';

export async function loader({ params }: LoaderFunctionArgs) {
  const src = api();
  const slug = params.slug ?? '';
  const [jam, entry] = await Promise.all([src.jam(slug), src.entry(slug, parseN(params.n) ?? 0)]);
  if (!jam || !entry) throw notFound();
  return { jam, entry };
}

export const meta = ({ loaderData }: { loaderData?: Awaited<ReturnType<typeof loader>> }) =>
  head(loaderData ? pageMeta.entry(loaderData.jam, loaderData.entry) : null);

export default function Page() {
  const { jam, entry } = useLoaderData<typeof loader>();
  return (
    <Shell>
      <EntryView
        jam={jam}
        entry={entry}
        canonical={canonicalOf(pageMeta.entry(jam, entry))}
        like={<LikeButton id={`${entry.jamSlug}/${String(entry.n)}`} />}
      />
    </Shell>
  );
}
