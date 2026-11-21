import { meta as pageMeta } from '@gallery/routes';
import { MethodView } from '@gallery/ui';
import { head, Shell } from '../lib';

export const meta = () => head(pageMeta.method('ssr'));

const DETAILS: [string, string][] = [
  ['When the HTML is made', 'On the server, for every request, streamed as it renders.'],
  ['Data', 'The KataJam API (L13 server), read by the server on every request.'],
  ['JavaScript sent', 'React and React Router, to hydrate the page and navigate without reloads.'],
  ['Freshness', 'Immediate: every request reads the API.'],
  ['Search', 'The server lists the entries from the API and filters them.'],
  ['Likes', 'Stored in this browser only (localStorage), never sent.'],
];

export default function Page() {
  return (
    <Shell>
      <MethodView details={DETAILS} />
    </Shell>
  );
}
