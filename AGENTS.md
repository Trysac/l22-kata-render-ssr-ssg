# Agents

Read [CLAUDE.md](CLAUDE.md): same rules for every coding agent. Start with `node scripts/doctor.mjs`,
then `pnpm run ci`. Shared code: `packages/{data,routes,ui,tokens}`; variants: `apps/{csr,ssr,ssg,
islands,isr}` (islands builds `apps/ssg/src`); local stack and gates: `scripts/`; benchmarks:
`bench/`.
