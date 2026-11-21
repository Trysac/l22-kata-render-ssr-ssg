import { useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { meta as pageMeta } from '@gallery/routes';
import { BoardView } from '@gallery/ui';
import { api, head, notFound, Shell } from '../lib';

export async function loader({ params }: LoaderFunctionArgs) {
  const src = api();
  const slug = params.slug ?? '';
  const [jam, board] = await Promise.all([src.jam(slug), src.board(slug)]);
  if (!jam || !board) throw notFound();
  return { jam, board };
}

export const meta = ({ loaderData }: { loaderData?: Awaited<ReturnType<typeof loader>> }) =>
  head(loaderData ? pageMeta.board(loaderData.jam) : null);

export default function Page() {
  const { jam, board } = useLoaderData<typeof loader>();
  return (
    <Shell>
      <BoardView jam={jam} board={board} />
    </Shell>
  );
}
