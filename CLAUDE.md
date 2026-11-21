# KataJam gallery in five rendering strategies (l22-kata-render-ssr-ssg)

The public gallery as CSR, SSR (streaming), SSG, ISR and islands on the same data, design and tests,
measured. This file is context for coding agents, not a security boundary.

Tracking: follow seguimiento-v2 (Trysac/00c-mirador/standard/seguimiento-v2.md). Keep
mirador.yaml, STATE.md and odd/tasks/*.md in that shape and update them with the state. Anything
that needs Miguel is `needs-miguel`.

## Hard rules

- The look lives in `packages/ui`; variants pass data and wire their router's link, nothing else.
- Routes come from `packages/routes`; entries are addressed by position, never by API id.
- Numbers in docs come from `evidence/` or `metrics/`; never typed.
- Benchmarks never run at the same time (shared ports and CPU).
- Edit files with the editor, not shell heredocs (escapes get rewritten).
- No Docker. Validation is local: `pnpm run ci`, `pnpm e2e`, `pnpm eval`.
- Every session, error and validation goes to `devlog/` (schema `devlog.v1`).
- Code, docs and commits in English, Conventional Commits, no co-author trailers.

## Commands

`pnpm build` · `pnpm stack` · `pnpm run ci` · `pnpm e2e` · `pnpm eval` · `node scripts/dump-gallery.ts`
· `node scripts/scale.ts` · `pnpm devlog:report`.
