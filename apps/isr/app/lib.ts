/** Shared by the ISR routes: data source, constants and head metadata. */
import type { Metadata } from 'next';
import { apiSource } from '@gallery/data';
import type { PageMeta } from '@gallery/routes';

export const BASE = '/isr/';
export const SITE = process.env.SITE_URL ?? 'https://render.example.com';
export const AS_OF = '2027-03-20T12:00:00Z';
export const api = () => apiSource(process.env.KATAJAM_API ?? 'http://127.0.0.1:22201');

export const canonicalOf = (m: PageMeta) => new URL(`/isr${m.path}`, SITE).toString();

export function metadataOf(m: PageMeta): Metadata {
  const url = canonicalOf(m);
  return {
    title: m.title,
    description: m.description,
    ...(m.noindex ? { robots: { index: false } } : { alternates: { canonical: url } }),
    openGraph: { type: 'website', title: m.title, description: m.description, url },
    twitter: { card: 'summary' },
  };
}
