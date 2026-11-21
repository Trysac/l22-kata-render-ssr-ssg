# KataJam rendering kata — state

Last update: 2026-11-21 (E5: five variants, CS1 and CS4, reviews applied; benchmarks and v1.0.0 closing)
Phase: E5 — benchmarks, README, release

## Waiting on Miguel
- Cloudflare token + domain to deploy the static variants (since 2026-11-21; ref odd/tasks/e4-e5-bench-release.md T7)
- ISR's CSP with inline scripts, ADR-0008 (since 2026-11-21; ref docs/handoff/miguel-checklist.md)
- Measurement on a dedicated runner with 5 runs, ADR-0006 (since 2026-11-21; ref docs/handoff/miguel-checklist.md)
- Repository visibility (stays private by rule) (since 2026-11-21; ref docs/handoff/miguel-checklist.md)

## Blocked
none

## Next step
- Miguel: docs/handoff/miguel-checklist.md (deploy first).

## Blocks
| Block | Content | Status | Verify |
|---|---|---|---|
| E1 | data, ui, routes, scale generator | done | `pnpm test` |
| E2 | ssg, islands, csr with e2e | done | `pnpm e2e` |
| E3 | ssr, isr with the local stack | done | `pnpm e2e` |
| E4 | Lighthouse, freshness, load, scale | done | `pnpm eval` |
| E5 | CS1, CS4, docs, reviews, release | done (deploy: needs-miguel) | `pnpm run ci` |
