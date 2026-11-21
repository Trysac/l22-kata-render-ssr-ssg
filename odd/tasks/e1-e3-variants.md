# E1–E3 Data, UI, routes and the five variants

Objective: packages data, ui, routes and the scale generator; the five variants with the common
e2e (sheet §14 E1–E3).
Branch: `main`
Delivery: direct merge to main after local validation
Runner: `pnpm run ci`

## Specs
- S1 Sheet §2, §3, §5: variants, shared data and design, routes
- S2 Sheet §7: common e2e, axe, visual parity, SEO without JavaScript

## Tasks
| ID | Task | Specs | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | Workspace, vendored spec and seed, data package, snapshot dump | S1 | inline | done | 93e2046 |
| T2 | Routes, ui, SSG and islands (Astro) | S1 | inline | done | 8c56d25 |
| T3 | CSR (Vite + React Router) and the local stack | S1 | inline | done | f79eac9 |
| T4 | SSR (React Router framework mode, streaming, nonce CSP) | S1 | inline | done | c2e1342 |
| T5 | ISR (Next.js 16) | S1 | inline | done | 9a30301 |
| T6 | E2E on five variants, visual parity, unit tests, gates, SEO crawl | S2 | inline | done | c2a6091 |
