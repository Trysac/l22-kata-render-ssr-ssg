# ADR-0002 — React Router 8 framework mode for SSR

- Status: accepted · Date: 2026-11-21

## Context

The sheet names React Router 7 in framework mode with streaming on Node. Wave 2 rule 8: the latest
stable version; React Router 8.5.2 is current.

## Decision

React Router 8.5.2 (framework mode, `ssr: true`, basename `/ssr/`), rendered with
`renderToPipeableStream`: browsers get the shell when it is ready, crawlers (isbot) the whole
document. Streaming is real where it matters: the ranking page awaits the jam and streams the
ranking (Suspense + `Await`); the other pages await their data before the shell (the first version
awaited everything everywhere, so "streaming" was nominal: architecture review AR-1). A small Node server (`scripts/serve-ssr.ts`, `@react-router/node` request listener) sets a
fresh CSP nonce per request through the router context; `entry.server` puts it on the header and on
every script.

## Consequences

Every request runs the loaders against L13's API: freshness is immediate, cost is per request
(evidence/load.json).
