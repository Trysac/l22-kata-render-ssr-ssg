# ADR-0005 — Search: a static index for static variants, API listing for the others

- Status: accepted · Date: 2026-11-21

## Context

The contract has no search endpoint. The sheet: static index in SSG and islands, API elsewhere.

## Decision

One search function (`search()` in packages/data: words over title, team and description, case-
and accent-insensitive, filters by jam and AI use) used everywhere. SSG and islands ship
`search-index.json` (compact rows) and search in the browser: SSG with a small script that renders
the same markup as the React view, islands with a React island. CSR, SSR and ISR list the entries
through the API and filter (CSR in the browser, SSR and ISR on the server; ISR's search page is
dynamic).

## Consequences

Identical results in the five variants (e2e G07–G09). Listing every entry per search is fine at seed
size and would need a search endpoint at scale.
