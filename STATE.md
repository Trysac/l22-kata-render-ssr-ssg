# KataJam rendering kata — state

Last update: 2026-11-22 (v1.0.3: static variants' CSP allows Cloudflare Web Analytics; v1.0.2: static variants live at https://render.josemiguelgomez.dev; private repository)
Phase: E5 — benchmarks, README, release

## Waiting on Miguel
- ISR's CSP with inline scripts, ADR-0008 (since 2026-11-21; ref docs/handoff/miguel-checklist.md)
- Measurement on a dedicated runner with 5 runs, ADR-0006 (since 2026-11-21; ref docs/handoff/miguel-checklist.md)
- Repository visibility (stays private by rule) (since 2026-11-21; ref docs/handoff/miguel-checklist.md)

## Blocked
none

## Next step
- Miguel: docs/handoff/miguel-checklist.md (the deploy is done).

## Blocks
| Block | Content | Status | Verify |
|---|---|---|---|
| E1 | data, ui, routes, scale generator | done | `pnpm test` |
| E2 | ssg, islands, csr with e2e | done | `pnpm e2e` |
| E3 | ssr, isr with the local stack | done | `pnpm e2e` |
| E4 | Lighthouse, freshness, load, scale | done | `pnpm eval` |
| E5 | CS1, CS4, docs, reviews, release | done (deployed 2026-11-22) | `pnpm run ci` |
