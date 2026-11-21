# ADR-0006 — Measuring on an emulated phone, locally

- Status: accepted · revisable-por-miguel · Date: 2026-11-21

Marker: `revisable-por-miguel`

## Context

The sheet measures on CI (`ubuntu-24.04`) with Lighthouse CI, 5 runs per URL, and k6 at 50 rps.
This program has no GitHub Actions and no Docker (protocol §3.0, §3.4).

## Decision

Lighthouse 13 (mobile profile: simulated slow 4G, 4× CPU) run locally on the six benchmark URLs of
every variant, 3 runs each by default (`LH_RUNS=5` for the sheet's count), median kept; INP measured
with Playwright and web-vitals (4× CPU, typing in the search box), because Lighthouse navigations
have no INP. Server load with autocannon (npm) instead of k6 (a downloaded binary), same rate and
duration. Results are marked indicative (shared laptop) in kata-metrics.

## Consequences

Figures compare variants on one machine; absolute values differ from a CI runner. Known small
asymmetries (architecture review AR-12): the static test server gzips synchronously per request,
the SSR server compresses with `compression` (no explicit flush while streaming), Next compresses
itself, and CSR's API calls pass through a local proxy hop. ISR's freshness figure is a worst case
(the change lands right after a regeneration); SSG and islands freshness excludes the deploy
upload.
