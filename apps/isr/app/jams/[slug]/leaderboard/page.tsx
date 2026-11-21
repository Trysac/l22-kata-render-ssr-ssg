import { notFound } from 'next/navigation';
import { meta } from '@gallery/routes';
import { AS_OF, api, metadataOf } from '../../../lib';
import { BoardView, Shell } from '../../../ui';

export const revalidate = 60;
// Every slug and entry is known at build time: unknown ones are 404 without an API call or a
// cached render (security review SR-7).
export const dynamicParams = false;

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  return (await api().jams()).map((j) => ({ slug: j.slug }));
}

async function load(slug: string) {
  const src = api();
  const [jam, board] = await Promise.all([src.jam(slug), src.board(slug)]);
  if (!jam || !board) notFound();
  return { jam, board };
}

export async function generateMetadata({ params }: { params: Params }) {
  return metadataOf(meta.board((await load((await params).slug)).jam));
}

export default async function Page({ params }: { params: Params }) {
  const { jam, board } = await load((await params).slug);
  return (
    <Shell asOf={AS_OF} renderedAt={new Date().toISOString()}>
      <BoardView jam={jam} board={board} />
    </Shell>
  );
}
