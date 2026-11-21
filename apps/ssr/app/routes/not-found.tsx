import { head } from '../lib';

export function loader() {
  throw new Response('Not found', { status: 404 });
}

export const meta = () => head(null);

export default function Page() {
  return null;
}
