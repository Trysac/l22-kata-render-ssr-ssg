import { meta } from '@gallery/routes';
import { AS_OF, metadataOf } from './lib';
import { NotFoundView, Shell } from './ui';

export const metadata = metadataOf(meta.notFound());

export default function NotFound() {
  return (
    <Shell asOf={AS_OF} renderedAt={new Date().toISOString()}>
      <NotFoundView />
    </Shell>
  );
}
