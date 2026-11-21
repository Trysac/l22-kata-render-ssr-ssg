# E4–E5 Benchmarks, change scenarios, docs, release

Objective: Lighthouse, freshness, load and scale benchmarks; CS1 and CS4; docs; reviews; v1.0.0.
Branch: `main` (change scenarios on `change/csN`, merged with --no-ff, then deleted; tags keep them)
Delivery: direct merge to main after local validation
Runner: `pnpm run ci`

## Specs
- S1 Sheet §9, §11: measurements
- S2 Spec change scenarios CS1, CS4
- S3 Sheet §10 and protocol §9: docs, reviews, release

## Tasks
| ID | Task | Specs | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | Benchmarks: Lighthouse + INP, freshness, autocannon load, 10,000-page build | S1 | inline | done | c054406 |
| T2 | CS1 AI usage criterion in the gallery | S2 | inline | done | b7aab73 |
| T3 | CS4 deadline and extensions | S2 | inline | done | 950a537 |
| T4 | Metrics, README EN/ES with decision matrix | S1 | inline | done | v1.0.0 |
| T5 | Three independent reviews and fixes | S3 | subagents | done | c054406 |
| T6 | v1.0.0 tag and release evidence | S3 | inline | done | v1.0.0 |
| T7 | Deploy the static variants to Cloudflare Pages | S3 | needs-miguel | blocked | |
