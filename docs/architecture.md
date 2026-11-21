# Architecture

```mermaid
flowchart LR
  SEED[(spec seed NDJSON)] -->|loaded through the API| L13[L13 server · /api/v1]
  L13 -->|dump-gallery| SNAP[(data/gallery.json)]
  GEN[scale generator] --> SCALE[(data/scale · 10,000 entries)]
  DATA[packages/data · apiSource / snapshotSource / search]
  UI[packages/ui · React components + CSS tokens] --> CSR & SSR & SSG & ISR & ISL
  ROUTES[packages/routes · paths, SEO meta] --> UI
  SNAP --> SSG[ssg · Astro] & ISL[islands · Astro + React islands]
  L13 --> CSR[csr · Vite SPA] & SSR[ssr · React Router 8, Node] & ISR[isr · Next.js 16]
  SW[L13 core in a service worker] -.public demo.-> CSR
```

## Packages

- `packages/data` — gallery types, `apiSource` (typed openapi-fetch client of the pinned contract),
  `snapshotSource`, `search`, the static search index, the scale generator.
- `packages/routes` — the routes, the six benchmark URLs, SEO metadata (title, description,
  canonical path, JSON-LD) and `jsonLdText`, which cannot break out of its script element.
- `packages/ui` — the design: layout, home, jam, entry, ranking, search, method and not-found
  views, the like button and the search island. Links go through a context so routers can plug in
  their link component without changing the markup. Covers are rendered as `data:` images.
- `packages/tokens` — design tokens (DTCG) → CSS custom properties.

## Variants

| Variant | Framework                           | When the HTML is made                               | Data               |
| ------- | ----------------------------------- | --------------------------------------------------- | ------------------ |
| csr     | Vite 8 + React Router 8 (library)   | in the browser, every visit                         | API at run time    |
| ssr     | React Router 8 (framework), Node 24 | on the server, every request, streamed              | API at run time    |
| ssg     | Astro 7                             | at build time, once                                 | snapshot at build  |
| isr     | Next.js 16 App Router               | at build, then regenerated after 60 s or on demand  | API when generated |
| islands | Astro 7 + React islands             | at build time, once; islands hydrate in the browser | snapshot at build  |

Same components, same CSS, same routes, same tests. What differs is where and when the HTML is
produced and how much JavaScript comes with it.

## Local stack

`scripts/stack.ts`: L13 seeded (22201), the static site with the CSR test build and the API proxy
(22202), SSR (22203), ISR (22204). Playwright, the SEO crawl and the Lighthouse, freshness and
load benchmarks start it; the scale benchmark only builds.
