import { Suspense } from 'react';
import { Await, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { meta as pageMeta } from '@gallery/routes';
import { BoardView, Loading } from '@gallery/ui';
import { api, head, notFound, Shell } from '../lib';

/**
 * Streaming SSR (L22 §2; architecture review AR-1): the jam is awaited, the ranking is not. The
 * shell and the heading go out at once; the table streams in when the API answers. Crawlers get
 * the complete document (entry.server waits for onAllReady for bots).
 */
export async function loader({ params }: LoaderFunctionArgs) {
  const src = api();
  const slug = params.slug ?? '';
  const jam = await src.jam(slug);
  if (!jam) throw notFound();
  const board = src.board(slug).then((b) => {
    if (!b) throw notFound();
    return b;
  });
  return { jam, board };
}

export const meta = ({ loaderData }: { loaderData?: Awaited<ReturnType<typeof loader>> }) =>
  head(loaderData ? pageMeta.board(loaderData.jam) : null);

export default function Page() {
  const { jam, board } = useLoaderData<typeof loader>();
  return (
    <Shell>
      <Suspense fallback={<Loading jam={jam} />}>
        <Await resolve={board}>{(b) => <BoardView jam={jam} board={b} />}</Await>
      </Suspense>
    </Shell>
  );
}
