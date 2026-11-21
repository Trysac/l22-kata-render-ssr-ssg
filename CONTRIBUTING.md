# Contributing

- Node 24 through `corepack pnpm` (pnpm downloads it for this project); Python tools in `.tools/venv`
  for the manifest check. Ports 22200–22299 on 127.0.0.1 only. A sibling checkout of
  `l13-kata-hexagonal-ddd` at tag `v1.0.0` provides the API (`L13_DIR`).
- Conventional Commits in English on `main`; larger changes on a branch merged with `--no-ff` after
  `pnpm run ci` is green (pre-push hook), branch deleted afterwards.
- A change to the gallery's look goes in `packages/ui` and shows in all five variants; the visual
  test fails until every variant matches.
- Figures in docs come from `evidence/` and `metrics/`; never type them.
- Every session, error and validation run goes to `devlog/` (schema `devlog.v1`).
