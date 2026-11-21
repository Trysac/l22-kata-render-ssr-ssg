# KataJam gallery in five rendering strategies

The KataJam public gallery (jams, entries, rankings, search) built five times — **CSR, SSR with
streaming, SSG, ISR and islands** — on the same data, the same React components and the same
tests, then measured: web vitals, SEO without JavaScript, how long a data change takes to show,
server cost, and build time at 110 and 10,000 pages.

[Español](README.es.md) · Licence MIT · Status: v1.0.1, private repository · Local gates:
`pnpm run ci` / `pnpm e2e` / `pnpm eval` (no GitHub Actions, no Docker)

| Variant   | Framework                                | When the HTML is made                                          |
| --------- | ---------------------------------------- | -------------------------------------------------------------- |
| `csr`     | Vite 8 + React Router 8 (library mode)   | in the browser, on every visit                                 |
| `ssr`     | React Router 8 (framework mode), Node 24 | on the server, on every request, streamed                      |
| `ssg`     | Astro 7                                  | once, at build time; no JavaScript                             |
| `isr`     | Next.js 16 App Router                    | at build time, then regenerated after 60 s or on demand        |
| `islands` | Astro 7 + React islands                  | once, at build time; React only for the like button and search |

All five share `packages/data` (one API client and one snapshot reader), `packages/ui` (the
design) and `packages/routes` (the URLs and SEO metadata). The visual test holds them to the same
pixels (≤ 1 % difference), and the same 24 tests pass on each (12 flows, axe on five pages, HTML
without JavaScript, six visual pages).

![Final ranking of Winter Echoes Jam 2027, static (SSG) variant](docs/img/preview.png)

<img src="docs/img/entry-dark.png" alt="Entry page, dark theme" width="49%"> <img src="docs/img/method-light.png" alt="How the SSG variant renders" width="49%">

<img src="docs/img/home-mobile-light.png" alt="Home on a phone, light theme" width="24%"> <img src="docs/img/search-mobile-dark.png" alt="Search on a phone, dark theme" width="24%">

## Results

Measured by scripts on one shared laptop (Windows 11, Ryzen 5 7520U, 8 vCPU, 16 GB): compare the
variants with each other, not with other machines. Sources: `evidence/lighthouse.json`,
`freshness.json`, `load.json`, `scale.json`, `seo.json`, `comparison.json`;
`metrics/kata-metrics.<variant>.json`.

| Medians over 6 URLs (Lighthouse 13 mobile, 3 runs) | csr          | ssr     | ssg     | isr     | islands |
| -------------------------------------------------- | ------------ | ------- | ------- | ------- | ------- |
| Performance score                                  | 100          | 100     | 100     | 98.5    | 100     |
| LCP (ms)                                           | 791          | 771     | 752     | 763     | 752     |
| LCP of the entry page (ms)                         | 2021         | 1819    | 751     | 1962    | 757     |
| Total blocking time (ms)                           | 0            | 0       | 0       | 125     | 0       |
| TTFB (ms)                                          | 1            | 81      | 1       | 3       | 1       |
| JavaScript (KiB)                                   | 104          | 119     | **0**   | 144     | 37      |
| Data fetched after load (KiB)                      | 56           | 1       | 0       | 30      | 0       |
| INP, typing in search, 4× CPU (ms)                 | 32           | 24      | 16      | 24      | 24      |
| Pages indexable without JavaScript                 | **0** of 109 | 109/109 | 109/109 | 109/109 | 109/109 |

| Freshness: rename an entry, seconds until visible | csr | ssr | ssg          | isr                             | islands      |
| ------------------------------------------------- | --- | --- | ------------ | ------------------------------- | ------------ |
|                                                   | 0.3 | 0.1 | 5.0 + deploy | 59.2 worst case · 0.1 on demand | 5.3 + deploy |

| Server cost at 50 rps (autocannon, 2 min, 6 URLs) | ssr                      | isr        |
| ------------------------------------------------- | ------------------------ | ---------- |
| Rate reached                                      | **14.2 rps** (saturated) | 49.1 rps   |
| Latency p50 / p99 at that rate (ms)               | 1793 / 5685              | 600 / 3731 |
| CPU per request: variant server + API (ms)        | 14.3 + 74.7              | 4.5 + 15.9 |
| vCPU needed for 50 rps                            | 4.5                      | 1.25       |

CSR, SSG and islands have no server of their own: their cost is the CDN.

| Build                            | csr | ssr | ssg      | isr                                 | islands |
| -------------------------------- | --- | --- | -------- | ----------------------------------- | ------- |
| Seed, 111 pages (s)              | 0.7 | 2.1 | 4.4      | 11.0 from a snapshot · 169 from L13 | 4.7     |
| 10,000 entries, 11,004 pages (s) | 1.5 | 2.2 | **91.9** | **942.7**                           | 130.4   |
| Output at 10,000 entries (MB)    | —   | —   | 68.6     | 517.2                               | 126.2   |

What the numbers say:

- **SSG wins every reader-side figure** (0 KiB of JavaScript, fastest LCP on every page) and loses
  freshness: a change waits for a build (5 s here, plus the upload).
- **Islands cost 37 KiB of JavaScript** on the pages that have an island and nothing elsewhere,
  but Astro inlines its island runtime in each such page: the whole islands site weighs about
  twice the SSG site in HTML (`comparison.json`).
- **CSR is the only variant a crawler cannot read** (0 of 109 pages) and cannot answer 404 to an
  unknown page; its entry page paints the cover late (2 s LCP).
- **SSR is fresh at once and costs per request**: on this machine it saturates at ~14 rps because
  every page queries the API (75 CPU-ms in L13 per page view). Caching the API reads would be the
  first fix.
- **ISR serves cached pages at 50 rps with a quarter of SSR's CPU**, but its freshness is up to a
  minute (or on demand), it ships the most JavaScript (144 KiB, 125 ms of blocking time), it
  builds slowest at scale (16 minutes for 11,004 pages, 517 MB) and it needs a weaker CSP
  ([ADR-0008](docs/adr/0008-csp-per-variant.md)).

## Decision matrix

| If your site…                                                               | Choose      | Because                                                            |
| --------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------ |
| changes rarely, has up to thousands of pages, no server budget              | **SSG**     | 0 KiB of JS, fastest everywhere, free hosting; a change is a build |
| is mostly static but has a few interactive widgets                          | **Islands** | JS only where the widget is; same hosting as SSG                   |
| changes every hour, has 10,000+ pages, can run a server                     | **ISR**     | cached pages at low CPU; on-demand revalidation for urgent changes |
| shows per-request data (prices, stock, personalisation) and must be indexed | **SSR**     | always fresh; budget CPU per request and cache the data layer      |
| is an app behind a login that crawlers never see                            | **CSR**     | simplest hosting; SEO does not matter there                        |

## When NOT to use each

- **CSR** — not for public content that must be found: crawlers get an empty shell and unknown
  pages answer 200.
- **SSR** — not when traffic is high and data is shared by everyone: you pay CPU for every view
  of the same page (here 4.5 vCPU for 50 rps).
- **SSG** — not when data changes faster than you can rebuild, or when builds grow too long (92 s
  at 11,000 pages here, and it grows with the page count).
- **ISR** — not when a minute-old page is wrong, when a strict CSP is required, or when build
  time and output size at scale matter (943 s and 517 MB at 11,000 pages).
- **Islands** — not when most of the page is interactive: it becomes an SPA with extra steps, and
  every island page carries Astro's island runtime.

## Run it

Needs Node 24 (pnpm downloads it), pnpm 10, and a sibling checkout of
[l13-kata-hexagonal-ddd](https://github.com/Trysac/l13-kata-hexagonal-ddd) at tag `v1.0.0` (its
server is the API of CSR's tests, SSR and ISR; the benchmarks were measured at 00e684a, just
before that tag).

```sh
corepack pnpm install
corepack pnpm build          # the five variants (~3 min, starts L13 for ISR)
corepack pnpm stack          # http://127.0.0.1:22202/ (csr, ssg, islands) · :22203/ssr/ · :22204/isr/
```

| Command                   | What it does                                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm run ci`             | format, lint, tokens, types (incl. ISR), 64 unit tests, API types, build, dist checks, manifests, dead code, secrets, audit (~1 min; also the pre-push hook) |
| `pnpm e2e`                | 120 Playwright tests (24 per variant) and the SEO crawl                                                                                                      |
| `pnpm eval`               | Lighthouse + INP, freshness, load, scale (~50 min)                                                                                                           |
| `node scripts/metrics.ts` | kata-metrics per variant and the comparison                                                                                                                  |

## What is not done

The static variants are not deployed yet (needs Miguel's Cloudflare account). Not built: the
status page (u183), the results page with charts on Pages, u158 (the CSP is written by hand) and
u177 (axe covers accessibility), the video and the Resonar post. Lighthouse ran 3 times per URL
instead of 5 ([ADR-0006](docs/adr/0006-mobile-emulated-measurement.md)). ISR revalidates by path,
not by tag ([ADR-0003](docs/adr/0003-nextjs-for-isr.md)). The public CSR demo uses L13's smaller
demo seed ([ADR-0009](docs/adr/0009-csr-two-builds.md)).

## Documentation

[Architecture](docs/architecture.md) · [Routes](docs/routes.md) · [ADRs](docs/adr/README.md) ·
[Runbook](docs/runbook.md) · [Deploy](docs/deploy.md) ·
[Threat model](docs/security/threat-model.md) · [Reviews](docs/reviews/README.md) ·
[Development report](docs/development-report.md) · [Handoff](docs/handoff/miguel-checklist.md)
