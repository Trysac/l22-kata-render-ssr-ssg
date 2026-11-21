# ADR-0001 — Astro for SSG and islands, from one source tree

- Status: accepted · Date: 2026-11-21

## Context

The sheet (§2) asks for an all-static variant and a static variant with interactive islands, and
for the five variants to differ only in strategy (risk §13: strategy must not be confused with
framework).

## Decision

Astro 7 for both, from one source tree: `apps/ssg/src` built twice. `VARIANT=ssg` renders every page
to HTML and ships no JavaScript except the search script; `VARIANT=islands` (apps/islands) adds the
React like button (`client:visible`) and the React search (`client:load`). Pages render the shared
React components on the server (`@astrojs/react`); one React tree per page, because React context
does not cross Astro slots (a slotted component lost the base path, devlog E008).

## Consequences

The SSG/islands difference is exactly the islands. Measured cost of islands: Astro inlines its
island runtime on every page that has one, so the islands site weighs about twice the SSG site in
HTML (evidence/comparison.json, `htmlKiB` per variant). SSG and islands share one hashed CSP, so
pure SSG pages also allow the island runtime's hashes they do not use (security review SR-11).
