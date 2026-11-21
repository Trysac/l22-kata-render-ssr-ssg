# Reviews

Three independent, read-only reviews ran on 2026-11-21 against `950a537` (after CS1 and CS4), each
by an agent that received the code and the sheet, not the author's conclusions. Benchmarks were
stopped, every accepted fix landed in `c054406`, and all measurements were then taken again from
scratch.

UI/UX audit, 2026-11-21 (v1.0.1): [ux-audit-2026-11-21.md](ux-audit-2026-11-21.md): 0 high, 3 medium, 4
low; 4 fixed, 1 medium needs-miguel (seed text), 2 low left with reasons.

| Review                                       | Findings    | Fixed | Accepted / documented |
| -------------------------------------------- | ----------- | ----- | --------------------- |
| [Code](code.md)                              | 14          | 13    | 1                     |
| [Security](security.md)                      | 11          | 7     | 4                     |
| [Architecture and evidence](architecture.md) | 12 + claims | 9     | 3                     |
