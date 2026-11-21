# ADR-0004 — One data package: API at run time, snapshot at build time

- Status: accepted · Date: 2026-11-21

## Context

Same data in five variants (sheet §3), some reading at run time (CSR, SSR, ISR), some at build time
(SSG, islands). API ids are random per load (L13 `randomBytes`), so URLs cannot use them.

## Decision

`packages/data` defines the gallery types and one `GallerySource` interface with two
implementations: `apiSource` (typed openapi-fetch client of the pinned contract) and
`snapshotSource` (an in-memory `katajam-gallery.v1`). `data/gallery.json` is dumped from L13 after
loading the spec seed through its public API (`scripts/dump-gallery.ts`), with the same
`apiSource`. Entries are addressed by position: `/jams/<slug>/entries/<n>/`, n = 1-based position in
the jam's oldest-first list, fixed by the seed in every runtime.

## Consequences

Every variant shows the same entry at the same URL (e2e G04, visual parity). The 10,000-entry set
is generated in the same shape (packages/data/src/scale.ts, deterministic).
