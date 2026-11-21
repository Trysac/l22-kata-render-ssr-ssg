# ADR-0008 — CSP per variant, and why ISR allows inline scripts

- Status: accepted · revisable-por-miguel · Date: 2026-11-21

Marker: `revisable-por-miguel`

## Context

The sheet: CSP per variant, nonces in SSR and ISR, hashes in the static ones.

## Decision

- SSG and islands: Astro's hashed CSP meta (`script-src 'self'` plus the hashes of its inline
  scripts, including the island runtime).
- CSR: a CSP meta with `script-src 'self'` (one external module, no inline script).
- SSR: a fresh nonce per request (ADR-0002), header CSP `script-src 'self' 'nonce-…'`.
- ISR: `script-src 'self' 'unsafe-inline'`. A nonce makes Next.js render every request dynamically,
  which removes the cached HTML that defines ISR; and Next inlines its RSC payload in scripts whose
  content changes per page, so a static hash list is not possible.

## Consequences

ISR has the weakest script policy of the five: an injection that reaches the HTML would run. Seed
content is escaped by React (unit tests with malicious titles), covers are `data:` images, JSON-LD
is escaped. Alternatives if this matters: SSR instead of ISR, or Next's experimental SRI with
`strict-dynamic` once it covers the inline payload.
