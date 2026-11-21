import { SITE } from '../lib';

export function loader() {
  return new Response(
    `User-agent: *\nAllow: /\nSitemap: ${new URL('/ssr/sitemap.xml', SITE).toString()}\n`,
    {
      headers: { 'content-type': 'text/plain' },
    },
  );
}
