'use client';
/**
 * The shared design inside a client boundary: @gallery/ui uses React context (and the like button
 * uses state), so Next renders it as client components; pages pass plain data only.
 */
import NextLink from 'next/link';
import type { ReactNode } from 'react';
import { GalleryProvider, Layout, type LinkComponent } from '@gallery/ui';

export {
  BoardView,
  EntryView,
  Home,
  JamView,
  LikeButton,
  MethodView,
  NotFoundView,
  SearchView,
} from '@gallery/ui';

const BASE = '/isr/';
const Link: LinkComponent = ({ href, className, children }) => (
  <NextLink
    href={href.startsWith(BASE) ? `/${href.slice(BASE.length)}` : href}
    className={className}
  >
    {children}
  </NextLink>
);

export function Shell({
  asOf,
  renderedAt,
  children,
}: {
  asOf: string;
  renderedAt: string;
  children: ReactNode;
}) {
  return (
    <GalleryProvider variant="isr" base={BASE} Link={Link}>
      <Layout generatedAt={asOf} renderedAt={renderedAt}>
        {children}
      </Layout>
    </GalleryProvider>
  );
}
