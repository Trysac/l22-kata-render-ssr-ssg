import { notFound } from 'next/navigation';
import { meta } from '@gallery/routes';
import { AS_OF, api, canonicalOf, metadataOf } from '../../../../lib';
import { JsonLd } from '../../../../JsonLd';
import { EntryView, LikeButton, Shell } from '../../../../ui';

export const revalidate = 60;
export const dynamicParams = true;

type Params = Promise<{ slug: string; n: string }>;

export async function generateStaticParams() {
  const src = api();
  const all = await src.allEntries();
  return all.map((e) => ({ slug: e.jamSlug, n: String(e.n) }));
}

async function load(slug: string, n: string) {
  const src = api();
  const [jam, entry] = await Promise.all([src.jam(slug), src.entry(slug, Number(n))]);
  if (!jam || !entry) notFound();
  return { jam, entry };
}

export async function generateMetadata({ params }: { params: Params }) {
  const p = await params;
  const { jam, entry } = await load(p.slug, p.n);
  return metadataOf(meta.entry(jam, entry));
}

export default async function Page({ params }: { params: Params }) {
  const p = await params;
  const { jam, entry } = await load(p.slug, p.n);
  const m = meta.entry(jam, entry);
  return (
    <Shell asOf={AS_OF}>
      <JsonLd data={m.jsonLd} />
      <EntryView
        jam={jam}
        entry={entry}
        canonical={canonicalOf(m)}
        like={<LikeButton id={`${entry.jamSlug}/${String(entry.n)}`} />}
      />
    </Shell>
  );
}
