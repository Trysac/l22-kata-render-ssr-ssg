/** What every SSR route shares: the API source, the page shell and the head. */
import type { ReactNode } from 'react';
import { Link as RouterLink, useRouteLoaderData, type MetaDescriptor } from 'react-router';
import { apiSource } from '@gallery/data';
import type { PageMeta } from '@gallery/routes';
import { GalleryProvider, Layout, type LinkComponent } from '@gallery/ui';

export const BASE = '/ssr/';
export const SITE = process.env.SITE_URL ?? 'https://render.example.com';
export const AS_OF = '2027-03-20T12:00:00Z';
export const api = () => apiSource(process.env.KATAJAM_API ?? 'http://127.0.0.1:22201');

const Link: LinkComponent = ({ href, className, children }) => (
  <RouterLink
    to={href.startsWith(BASE) ? `/${href.slice(BASE.length)}` : href}
    className={className}
  >
    {children}
  </RouterLink>
);

export function Shell({ children }: { children: ReactNode }) {
  // The request time, from the root loader: computed once on the server, so hydration matches.
  const renderedAt = useRouteLoaderData<{ renderedAt?: string }>('root')?.renderedAt;
  return (
    <GalleryProvider variant="ssr" base={BASE} Link={Link}>
      <Layout generatedAt={AS_OF} {...(renderedAt ? { renderedAt } : {})}>
        {children}
      </Layout>
    </GalleryProvider>
  );
}

export const canonicalOf = (m: PageMeta) =>
  new URL(`${BASE.replace(/\/$/, '')}${m.path}`, SITE).toString();

/** PageMeta → React Router meta descriptors (title, description, canonical, Open Graph, JSON-LD). */
export function head(m: PageMeta | null): MetaDescriptor[] {
  if (!m)
    return [{ title: 'Page not found — KataJam gallery' }, { name: 'robots', content: 'noindex' }];
  const url = canonicalOf(m);
  return [
    { title: m.title },
    { name: 'description', content: m.description },
    ...(m.noindex
      ? [{ name: 'robots', content: 'noindex' }]
      : [{ tagName: 'link', rel: 'canonical', href: url }]),
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: m.title },
    { property: 'og:description', content: m.description },
    { property: 'og:url', content: url },
    { name: 'twitter:card', content: 'summary' },
    ...(m.jsonLd ? [{ 'script:ld+json': m.jsonLd }] : []),
  ] as MetaDescriptor[];
}

export const notFound = () => new Response('Not found', { status: 404 });
