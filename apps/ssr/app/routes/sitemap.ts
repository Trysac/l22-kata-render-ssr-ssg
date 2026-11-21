import { collect } from '@gallery/data';
import { allPaths } from '@gallery/routes';
import { api, SITE } from '../lib';

export async function loader() {
  const g = await collect(api(), '', 'api');
  const urls = allPaths(g)
    .filter((p) => !p.startsWith('/search/'))
    .map((p) => `  <url><loc>${new URL(`/ssr${p}`, SITE).toString()}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'content-type': 'application/xml' } },
  );
}
