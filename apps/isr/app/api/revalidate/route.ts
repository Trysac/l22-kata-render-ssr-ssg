/**
 * On-demand revalidation (L22 §3, §8): POST /isr/api/revalidate?path=/jams/<slug>/… with the
 * header `x-revalidate-secret` equal to REVALIDATE_SECRET (local environment only). Without the
 * variable the endpoint is closed.
 */
import { revalidatePath } from 'next/cache';
import { timingSafeEqual } from 'node:crypto';

export const dynamic = 'force-dynamic';

/** Constant time for equal-length inputs; byte lengths compared first (code review CR-14). */
function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET ?? '';
  const given = request.headers.get('x-revalidate-secret') ?? '';
  if (secret.length < 16 || !same(given, secret))
    return Response.json({ revalidated: false }, { status: 401 });
  const path = new URL(request.url).searchParams.get('path') ?? '';
  // Anchored, bounded quantifiers on a short path: no backtracking risk.
  // eslint-disable-next-line security/detect-unsafe-regex
  if (!/^\/(jams\/[a-z0-9][a-z0-9-]{2,63}\/(entries\/\d{1,5}\/|leaderboard\/)?)?$/.test(path))
    return Response.json({ revalidated: false, error: 'bad path' }, { status: 400 });
  revalidatePath(path);
  await Promise.resolve();
  return Response.json({ revalidated: true, path });
}
