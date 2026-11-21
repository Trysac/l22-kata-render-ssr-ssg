import type { MetadataRoute } from 'next';
import { SITE } from './lib';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: new URL('/isr/sitemap.xml', SITE).toString(),
  };
}
