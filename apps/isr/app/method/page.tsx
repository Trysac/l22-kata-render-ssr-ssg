import { meta } from '@gallery/routes';
import { AS_OF, metadataOf } from '../lib';
import { MethodView, Shell } from '../ui';

export const metadata = metadataOf(meta.method('isr'));

const DETAILS: [string, string][] = [
  [
    'When the HTML is made',
    'At build time for every page, then again in the background when a cached page is older than 60 s, or at once when the data owner calls the revalidation endpoint.',
  ],
  ['Data', 'The KataJam API (L13 server), read when a page is generated.'],
  [
    'JavaScript sent',
    'React and the Next.js runtime, to hydrate the page and navigate without reloads.',
  ],
  [
    'Freshness',
    'Up to 60 s plus one request (stale-while-revalidate), or immediate with on-demand revalidation.',
  ],
  ['Search', 'Rendered per request on the server (the query is part of the URL).'],
  ['Likes', 'Stored in this browser only (localStorage), never sent.'],
];

export default function Page() {
  return (
    <Shell asOf={AS_OF} renderedAt={new Date().toISOString()}>
      <MethodView details={DETAILS} />
    </Shell>
  );
}
