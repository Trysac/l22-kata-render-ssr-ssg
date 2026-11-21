# Security review

No high-severity findings. Resolution commit `c054406`.

| ID    | Severity | Finding                                                                             | Resolution                                                                                                         |
| ----- | -------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| SR-1  | medium   | ISR allows inline scripts                                                           | Accepted trade-off (ADR-0008, revisable-por-miguel)                                                                |
| SR-2  | low      | Build and source links from data not scheme-checked                                 | Only `https:` kept (`httpsOnly`), unit test                                                                        |
| SR-3  | low      | Threat model claimed an SSR header test and "never sent" coverage that do not exist | Wording corrected                                                                                                  |
| SR-4  | low      | 404 lookup in the test server could read outside its folder                         | Containment check on every candidate                                                                               |
| SR-5  | low      | Proxied API responses carried no security headers                                   | `nosniff` and `default-src 'none'` added                                                                           |
| SR-6  | low      | Astro's CSP meta comes after the head's title, meta and JSON-LD                     | Documented: nothing before it executes (JSON-LD is a data block); Pages cannot carry per-page hashes in `_headers` |
| SR-7  | low      | ISR rendered any requested slug                                                     | `dynamicParams = false`                                                                                            |
| SR-8  | info     | Revalidation secret file permissions and lifetime                                   | Owner-only, removed on exit, a given secret is never written                                                       |
| SR-9  | info     | SSR HTML without `nosniff` / `Referrer-Policy`                                      | Added                                                                                                              |
| SR-10 | info     | Temporal polyfill copied without a hash; audit skipped offline                      | Documented                                                                                                         |
| SR-11 | info     | Pure SSG pages allow the island runtime's hashes                                    | Documented (ADR-0001)                                                                                              |
