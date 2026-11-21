# Threat model

Scope: five read-only renderings of public data, a demo "like" stored in the visitor's browser,
and one write endpoint (ISR on-demand revalidation). No accounts, no secrets in clients.

| Asset / boundary          | Threat                                       | Control                                                                                                                               | Tested by                                   |
| ------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Seed content in pages     | XSS through titles, team names, descriptions | React escaping in every variant; no `dangerouslySetInnerHTML` except JSON-LD through `jsonLdText` (escapes `<`, `>`, `&`)             | `tests/unit/ui.test.tsx` (malicious titles) |
| Covers (SVG from the API) | Script in SVG                                | Rendered as `<img src="data:…">`, never inlined                                                                                       | unit test                                   |
| Scripts                   | Injected script runs                         | CSP per variant (ADR-0008): hashes (Astro), `'self'` (CSR), per-request nonce (SSR); ISR allows inline scripts (documented trade-off) | `scripts/check-dist.ts`, SSR header test    |
| ISR revalidation endpoint | Cache flushing by anyone                     | Closed unless `REVALIDATE_SECRET` (≥ 16 chars) is set; constant-time compare; path whitelist                                          | manual, `bench/freshness.ts` uses it        |
| Search parameters         | Injection, huge queries                      | `parseSearch` whitelists `jam` and `ai`, caps `q` at 100 characters; search is a pure filter                                          | unit tests                                  |
| CSR test proxy            | Open proxy                                   | `scripts/serve.ts` proxies one fixed prefix to one fixed target, loopback only, tests only                                            | —                                           |
| Likes                     | Privacy                                      | `localStorage` only, never sent; stated on the page                                                                                   | e2e G12                                     |
| Supply chain              | Vulnerable packages                          | Exact pins and lockfile, `pnpm audit` and gitleaks in every `pnpm run ci`                                                             | ci                                          |

Out of scope: Trusted Types, CSP reporting, Next's experimental SRI.
