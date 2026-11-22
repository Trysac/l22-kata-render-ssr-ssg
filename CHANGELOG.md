# Changelog

## 1.0.3 — 2026-11-22

- The CSP of the deployed pages allows Cloudflare Web Analytics, the cookieless beacon that Cloudflare Pages injects into
  every page: `script-src` adds `https://static.cloudflareinsights.com` and `connect-src` adds `https://cloudflareinsights.com`
  in `apps/csr/index.html`, `apps/ssg/astro.config.ts` (SSG and islands) and the landing page in `scripts/build-all.ts`
  (which had neither directive, so both get only that host). Nothing else is loosened; SSR and ISR stay local and unchanged;
  `scripts/check-dist.ts` pins both hosts.

## 1.0.2 — 2026-11-22

- The three static variants are live on Cloudflare Pages: https://render.josemiguelgomez.dev (`/csr/`, `/ssg/`, `/islands/`,
  built with `SITE_URL` set to that origin). SSR and ISR stay local demos. `portfolio.yaml`
  `links.demo` points to it.

## 1.0.1 — 2026-11-21

UI/UX audit ([report](docs/reviews/ux-audit-2026-11-21.md)) and L13 on its release tag.

- L13 pinned to `v1.0.0` (62d6838): `L13_COMMIT`, the vendored service worker and a re-dumped
  `data/gallery.json` (one tie in one ranking now orders differently). Benchmarks not re-run.
- 44 px targets for the header, skip link, entry actions, search fields and like button; the
  method page no longer overflows on phones; ranking numbers right-aligned; readable timestamp on
  the static method page. Visual baselines updated from SSG; all five variants still match.
- README captures and Hub cover and gallery in `portfolio.yaml`.

## 1.0.0 — 2026-11-21

- The KataJam public gallery five times on one data package, one UI package and one route list:
  CSR (Vite 8 + React Router 8), SSR with streaming (React Router 8 framework mode), SSG and
  islands (Astro 7, one source tree), ISR (Next.js 16).
- Same 12 flows, axe, no-JS HTML check and visual parity (≤ 1 %) on all five; SEO crawl.
- Benchmarks: Lighthouse + INP, freshness, server load (autocannon), build at seed size and 10,000
  entries.
- Change scenarios CS1 and CS4 (tags `csN-before` / `csN-after`).
