# ADR-0009 — CSR: one app, two API locations

- Status: accepted · Date: 2026-11-21

## Context

CSR on static hosting has no server for the API. L13's core runs in a service worker (as in L21),
but loading the full spec seed there takes about 50 seconds (devlog E006).

## Decision

One source, two builds (`VITE_CSR_API`): the public demo (`dist/csr`) uses the service-worker core
with L13's smaller demo seed (its method page says so); the build for tests and measurements
(`dist-bench/csr`) calls L13's server through a same-origin proxy (`scripts/serve.ts`), the same
backend SSR and ISR use, so CSR's numbers compare like for like. The data router is created after
the core controls the page (a router starts its first loader on creation, devlog E004).

## Consequences

The public CSR demo shows fewer entries than the other variants; every measurement and test uses
the full seed.
