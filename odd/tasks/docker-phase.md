# Docker phase

Objective: Not applicable for the static variants; SSR and ISR run on Node locally without Docker
(protocol §3.0). The sheet's `docker compose up` becomes `pnpm stack`.
Branch: `main`
Delivery: direct merge to main after local validation
Runner: `pnpm run ci`

## Specs
- S1 Protocol §3.0

## Tasks
| ID | Task | Specs | Route | Status | Commit |
|---|---|---|---|---|---|
| T1 | Compose file for SSR and ISR | S1 | inline | dropped (no Docker; pnpm stack) |  |
