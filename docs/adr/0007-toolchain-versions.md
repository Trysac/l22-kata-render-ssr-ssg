# ADR-0007 — Toolchain versions newer than the sheet

- Status: accepted · Date: 2026-11-21

## Context

The sheet names Vite 7, React Router 7, Next.js 16, Astro 5 and TypeScript 5, "to be checked"; wave
2 rule 8: the latest stable, recorded here.

## Decision

Node 24.22.3 (pnpm `devEngines`), pnpm 10.34.9, TypeScript 6.0.3, React 19.3.1, Vite 8.3.8 with
@vitejs/plugin-react 6.3.0, React Router 8.5.2, Astro 7.4.13 with @astrojs/react 7.1.9, Next.js
16.4.6, openapi-fetch 0.17.0, Vitest 5.1.1, Playwright 1.65.1, Lighthouse 13.6.0, autocannon 9.0.0.
Pinned exactly in the package files and the lockfile.

## Consequences

Upgrades are explicit commits; `pnpm audit` runs in `pnpm run ci`.
