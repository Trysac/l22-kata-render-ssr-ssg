import { featured } from '@gallery/data';
import { meta } from '@gallery/routes';
import { AS_OF, api, metadataOf } from './lib';
import { JsonLd } from './JsonLd';
import { Home, Shell } from './ui';

export const revalidate = 60;
// Every slug and entry is known at build time: unknown ones are 404 without an API call or a
// cached render (security review SR-7).
export const dynamicParams = false;

async function load() {
  const src = api();
  const jams = featured(await src.jams());
  const lists = await Promise.all(jams.map((j) => src.entries(j.slug)));
  return { jams, counts: Object.fromEntries(jams.map((j, i) => [j.slug, lists[i]?.length ?? 0])) };
}

export async function generateMetadata() {
  return metadataOf(meta.home((await load()).jams));
}

export default async function Page() {
  const { jams, counts } = await load();
  return (
    <Shell asOf={AS_OF} renderedAt={new Date().toISOString()}>
      <JsonLd data={meta.home(jams).jsonLd} />
      <Home jams={jams} counts={counts} />
    </Shell>
  );
}
