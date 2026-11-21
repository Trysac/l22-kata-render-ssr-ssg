# Deploy

Target (wave 2 rule 4): Cloudflare Pages for the three static variants, under one site:
`render.<PORTFOLIO_DOMAIN>/csr/`, `/ssg/`, `/islands/`, with the landing page at `/`. SSR and ISR
have no public deployment (sheet §9): they run locally with the stack, and their results are in
`evidence/`. Nothing is deployed yet: it needs Miguel's Cloudflare token and domain.

```sh
pnpm build
pnpm exec wrangler pages deploy dist --project-name katajam-render --branch main
```

(wrangler is not a dependency of this repo yet: add it pinned when deploying.)

- `dist/_redirects` rewrites CSR deep links to its shell (`/csr/jams/*` → `/csr/index.html` 200).
- `dist/_headers`: `nosniff`, `Referrer-Policy`, HSTS, `frame-ancestors 'none'`, `Permissions-Policy`;
  `immutable` for hashed assets; `no-cache` for the CSR service worker and core.
- Each static page carries its own CSP meta (ADR-0008).
- SITE_URL must be set at build time to the real origin so canonical URLs and the sitemaps are right.
