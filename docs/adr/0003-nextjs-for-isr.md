# ADR-0003 — Next.js 16 App Router for ISR, with revalidation by path

- Status: accepted · Date: 2026-11-21

## Context

The sheet asks for ISR with `revalidate` and tag revalidation, on Next.js 16.

## Decision

Next.js 16.4.6, App Router, `basePath: /isr`. Every page sets `revalidate = 60` and prerenders at
build time with `generateStaticParams` from L13's API; search is dynamic (it depends on the query).
On-demand revalidation is a route handler, `POST /isr/api/revalidate?path=…`, closed unless the
local `REVALIDATE_SECRET` is set (constant-time comparison, a whitelist of paths). It revalidates by
path, not by tag: the data goes through openapi-fetch, which does not carry Next's fetch tags, and
the gallery's pages map one to one to paths. The shared React components use context, so they
render inside a client boundary (`app/ui.tsx`); pages pass plain data.

## Consequences

Freshness: 59.5 s with time-based revalidation, 0.1 s on demand (evidence/freshness.json). Build
workers capped at two (laptop limit). CSP: see ADR-0008.
