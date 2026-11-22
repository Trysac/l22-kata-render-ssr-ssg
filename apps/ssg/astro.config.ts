import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import { join } from 'node:path';

/**
 * SSG and islands are one Astro source tree (apps/ssg/src) built twice (L22 §2): VARIANT=ssg renders
 * every page to HTML with no client JavaScript except the search script; VARIANT=islands adds the
 * React islands (like button, search). apps/islands/astro.config.ts imports this with its variant.
 */
export function galleryConfig(variant: 'ssg' | 'islands') {
  const base = process.env.BASE_PATH ?? `/${variant}/`;
  return defineConfig({
    site: process.env.SITE_URL ?? 'https://render.example.com',
    base,
    root: import.meta.dirname,
    srcDir: join(import.meta.dirname, 'src'),
    outDir: process.env.OUT_DIR ?? join(import.meta.dirname, '..', '..', 'dist', variant),
    output: 'static',
    trailingSlash: 'always',
    build: { inlineStylesheets: 'never', format: 'directory', assets: '_assets' },
    integrations: [react()],
    security: {
      csp: {
        algorithm: 'SHA-256',
        directives: [
          "default-src 'self'",
          "img-src 'self' data:",
          "connect-src 'self' https://cloudflareinsights.com",
          "base-uri 'self'",
          "form-action 'self'",
          "object-src 'none'",
        ],
        // Cloudflare Web Analytics (cookieless): Pages injects its beacon script.
        scriptDirective: { resources: ["'self'", 'https://static.cloudflareinsights.com'] },
      },
    },
    vite: {
      define: { 'import.meta.env.VARIANT': JSON.stringify(variant) },
      build: { assetsInlineLimit: 0 },
    },
    devToolbar: { enabled: false },
    server: { host: '127.0.0.1', port: variant === 'ssg' ? 22210 : 22250 },
  });
}

export default galleryConfig('ssg');
