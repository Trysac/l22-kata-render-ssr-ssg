# Runbook

Ports: block 22200–22299. 22201 L13 · 22202 static site · 22203 SSR · 22204 ISR · 22210 / 22220 /
22230 / 22250 dev servers (ssg, csr, ssr, islands) · 22290 Lighthouse debugging port.

## Daily commands

```sh
corepack pnpm install
corepack pnpm build          # five variants (starts L13 for ISR when needed, ~2.5 min)
corepack pnpm stack          # everything up; open http://127.0.0.1:22202/ and :22203/ssr/ :22204/isr/
corepack pnpm run ci         # gates (~1 min; also the pre-push hook)
corepack pnpm e2e            # 120 tests on the five variants + the SEO crawl
corepack pnpm eval           # Lighthouse, freshness, load, scale (~45 min)
```

## Update the data snapshot

`node scripts/dump-gallery.ts` starts L13, loads the seed (~2 min) and rewrites
`data/gallery.json`; then `pnpm build`. The visual baselines change only if the seed changes.

## Revalidate an ISR page now

`REVALIDATE_SECRET` (≥ 16 characters) must be set for `scripts/serve-isr.ts` (it generates one per
run into `.cache/revalidate-secret`):

```sh
curl -X POST -H "x-revalidate-secret: $SECRET" "http://127.0.0.1:22204/isr/api/revalidate/?path=/jams/<slug>/entries/<n>/"
```

## Update L13 or the contract

L13: the SSR/ISR API runs from a sibling checkout (`L13_DIR`), pinned to tag `v1.0.0` (62d6838)
(`scripts/l13-server.ts` warns on another commit); the CSR demo core is vendored with SHA-256 in
`vendor/l13-browser-core/PROVENANCE.json`. Contract: copy the spec release into
`vendor/katajam-spec/`, run `pnpm api:types`, fix type errors, `pnpm run ci`.

## Visual baselines

`pnpm exec playwright test e2e/visual.spec.ts --project=ssg --update-snapshots`, then the full suite:
every other variant must match within 1 %.
