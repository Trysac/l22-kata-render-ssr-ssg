/**
 * Build-time data of the Astro variants: the Gallery snapshot (data/gallery.json, or GALLERY for
 * the 10,000-entry scale set), read once per build.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { snapshotSource, type Gallery } from '@gallery/data';

const file = process.env.GALLERY ?? join(process.cwd(), '..', '..', 'data', 'gallery.json');

let cached: Gallery | null = null;
export function gallery(): Gallery {
  cached ??= JSON.parse(readFileSync(file, 'utf8')) as Gallery;
  return cached;
}

export const source = () => snapshotSource(gallery());

export const variant = import.meta.env.VARIANT as 'ssg' | 'islands';

/** When this build ran: the 'page generated' time of every static page. */
export const BUILT_AT = new Date().toISOString();

export function counts(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of gallery().entries) out[e.jamSlug] = (out[e.jamSlug] ?? 0) + 1;
  return out;
}
