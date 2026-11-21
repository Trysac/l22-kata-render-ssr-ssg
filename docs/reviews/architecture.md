# Architecture and evidence review

Resolution commit `c054406`. The requirements table is reflected in the README ("What is not done").

| ID    | Finding                                                                        | Resolution                                                    |
| ----- | ------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| AR-1  | SSR "streaming" was nominal: every loader awaited all data                     | The ranking streams (Suspense + Await); ADR-0002 says where   |
| AR-2  | Build times polluted by benchmark builds                                       | Fixed (CR-2)                                                  |
| AR-3  | p90 as p95, fixed 120 s                                                        | Fixed (CR-3, CR-4)                                            |
| AR-4  | ISR scale build left in `.next` and reused; ISR build time understated         | ISR rebuilt from L13 after the scale run, reported separately |
| AR-5  | Lighthouse kB left out fetched data (CSR's API, the search index)              | `fetchKiB` and `totalKiB` reported                            |
| AR-6  | Lighthouse kept the run with the median score, not per-metric medians          | Per-metric medians per URL                                    |
| AR-7  | CS4 line not formatted; no gate recorded after the CS merges                   | Formatted; ci, e2e and eval rerun and logged                  |
| AR-8  | seo.json without time or commit; CSR row partly typed                          | `measuredAt`, `commit`; CSR's Open Graph measured             |
| AR-9  | ISR freshness is a worst case; static freshness excludes the upload            | Labelled in evidence and README                               |
| AR-10 | Tests broken come from commit trailers; CS1 invisible in the seed              | Documented; CS1 covered by unit tests                         |
| AR-11 | Islands search page loaded the SSG script                                      | SSG-only component                                            |
| AR-12 | Small server differences (sync gzip, compression without flush, CSR proxy hop) | Documented in ADR-0006                                        |

Claim mismatches corrected: "pixel-identical" (now: within 1 % of pixels), "SEO checks pass on every
variant" (four of five), ADR-0001 figures moved to evidence, ADR-0002 streaming, architecture.md
on which benchmarks start the stack, STATE.md and README created, the footer now shows the
generation time and points to the measurements.
