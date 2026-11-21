import { notFound } from 'next/navigation';
import { meta } from '@gallery/routes';
import { AS_OF, api, metadataOf } from '../../lib';
import { JsonLd } from '../../JsonLd';
import { JamView, Shell } from '../../ui';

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
  const [jam, entries] = await Promise.all([src.jam(slug), src.entries(slug)]);
  if (!jam) notFound();
  return { jam, entries };
}

export async function generateMetadata({ params }: { params: Params }) {
  const { jam, entries } = await load((await params).slug);
  return metadataOf(meta.jam(jam, entries.length));
}

export default async function Page({ params }: { params: Params }) {
  const { jam, entries } = await load((await params).slug);
  return (
    <Shell asOf={AS_OF} renderedAt={new Date().toISOString()}>
      <JsonLd data={meta.jam(jam, entries.length).jsonLd} />
      <JamView jam={jam} entries={entries} />
    </Shell>
  );
}
