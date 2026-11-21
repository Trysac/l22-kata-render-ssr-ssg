import { featured } from '@gallery/data';
import { meta } from '@gallery/routes';
import { AS_OF, api, metadataOf } from './lib';
import { JsonLd } from './JsonLd';
import { Home, Shell } from './ui';

export const revalidate = 60;
export const dynamicParams = true;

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
    <Shell asOf={AS_OF}>
      <JsonLd data={meta.home(jams).jsonLd} />
      <Home jams={jams} counts={counts} />
    </Shell>
  );
}
