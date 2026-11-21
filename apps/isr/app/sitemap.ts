import type { MetadataRoute } from 'next';
import { collect } from '@gallery/data';
import { allPaths } from '@gallery/routes';
import { api, SITE } from './lib';

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const g = await collect(api(), '', 'api');
  return allPaths(g)
    .filter((p) => !p.startsWith('/search/'))
    .map((p) => ({ url: new URL(`/isr${p}`, SITE).toString() }));
}
