import type { NextConfig } from 'next';

/**
 * ISR variant (L22 §2): pages are generated at build time from L13's API and regenerated in the
 * background at most every REVALIDATE seconds, or at once through /isr/api/revalidate.
 * The CSP cannot use nonces here: they force dynamic rendering, which is the opposite of ISR, and
 * Next inlines its RSC payload in scripts (ADR 0008, docs/security/threat-model.md).
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  basePath: '/isr',
  trailingSlash: true,
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@gallery/data', '@gallery/routes', '@gallery/ui'],
  // Laptop limit: at most two build workers (protocol §3.0).
  experimental: { cpus: 2 },
  headers() {
    return Promise.resolve([
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]);
  },
};

export default config;
