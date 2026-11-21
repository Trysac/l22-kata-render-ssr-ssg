import type { APIRoute } from 'astro';
import { allPaths } from '@gallery/routes';
import { gallery } from '../lib/data';

export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const urls = allPaths(gallery())
    .filter((p) => !p.startsWith('/search/'))
    .map((p) => `  <url><loc>${new URL(base + p, site).toString()}</loc></url>`);
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'content-type': 'application/xml' } },
  );
};
