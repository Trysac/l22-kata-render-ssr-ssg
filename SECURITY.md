# Security policy

- Five renderings of public, seeded data; no accounts and no secrets in any client. The only write
  endpoint is ISR's on-demand revalidation, closed unless a local secret is set.
- Content is escaped by React in every variant; covers are `data:` images; JSON-LD cannot close its
  script element. Unit tests use malicious titles.
- CSP per variant (ADR-0008): hashed (SSG, islands), `'self'` (CSR), per-request nonce (SSR); ISR
  allows inline scripts because nonces would disable its caching.
- Dependencies pinned in `pnpm-lock.yaml`; `pnpm audit --audit-level high` and gitleaks run in
  `pnpm run ci` and the pre-push hook. No GitHub automation (protocol §3.4).

Report vulnerabilities privately to the repository owner. Threat model:
[docs/security/threat-model.md](docs/security/threat-model.md). Review:
[docs/reviews/security.md](docs/reviews/security.md).
