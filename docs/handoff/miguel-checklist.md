# Miguel checklist (L22 · KataJam rendering kata)

Everything below needs Miguel's accounts or decisions. The factory left exact commands.

1. **Cloudflare**: token + domain, then deploy the three static variants (docs/deploy.md):
   `SITE_URL=https://render.<domain> pnpm build` and
   `pnpm exec wrangler pages deploy dist --project-name katajam-render` (add wrangler pinned).
   Then set `links.demo` in `portfolio.yaml`.
2. **ISR's CSP** ([ADR-0008](../adr/0008-csp-per-variant.md), `revisable-por-miguel`): ISR allows
   inline scripts because nonces would turn off its cache. Accept, or prefer SSR for pages that
   could ever render user content.
3. **Measurement on a dedicated runner** ([ADR-0006](../adr/0006-mobile-emulated-measurement.md),
   `revisable-por-miguel`): the figures come from a shared laptop with 3 Lighthouse runs per URL.
   For publication-grade numbers: `LH_RUNS=5 pnpm eval` on a quiet machine.
4. **Repository visibility**: private by your rule; `portfolio.yaml` has `visibility: private` and
   `draft: true`.
5. **L13 release tag**: done in v1.0.1: the server checkout and the vendored browser core are
   pinned to L13 `v1.0.0` (62d6838). The benchmarks in `evidence/` were measured at 00e684a and not
   re-run at the tag (`pnpm eval` takes ~50 min); L13's review fixes include its HTTP chassis, so
   SSR and ISR server figures may move slightly. Re-run `pnpm eval` before quoting them.
6. **Video and Resonar** (sheet §10): a short clip of the five variants side by side and of the
   freshness test; the post "One gallery, five rendering strategies, 10,000 pages: the numbers".
7. **English review** of the README and the method pages.
