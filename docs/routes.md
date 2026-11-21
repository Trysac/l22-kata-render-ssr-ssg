# Routes

The same public routes in the five variants (L22 §5), defined once in `packages/routes`. Every path
ends with a slash and lives under the variant's prefix.

| Route                         | Page                                                                 | Data                   |
| ----------------------------- | -------------------------------------------------------------------- | ---------------------- |
| `/`                           | Featured jams (results first)                                        | jams, entry counts     |
| `/jams/<slug>/`               | A jam: theme, dates, AI policy, criteria, entries                    | jam, entries           |
| `/jams/<slug>/entries/<n>/`   | An entry: cover, description, AI declaration, links, share URL, like | jam, entry             |
| `/jams/<slug>/leaderboard/`   | Final or provisional ranking                                         | jam, leaderboard       |
| `/search/?q=&jam=&ai=`        | Search with filters                                                  | entries (index or API) |
| `/method/`                    | How this variant renders                                             | —                      |
| `/sitemap.xml`, `/robots.txt` | For crawlers (not in CSR)                                            | every page             |

`<n>` is the entry's 1-based position in its jam's oldest-first list (ADR-0004).

| Variant | Prefix      | Where                                                        |
| ------- | ----------- | ------------------------------------------------------------ |
| csr     | `/csr/`     | Pages (demo) · `127.0.0.1:22202/csr/` (tests, L13 over HTTP) |
| ssg     | `/ssg/`     | Pages · `127.0.0.1:22202/ssg/`                               |
| islands | `/islands/` | Pages · `127.0.0.1:22202/islands/`                           |
| ssr     | `/ssr/`     | local · `127.0.0.1:22203/ssr/`                               |
| isr     | `/isr/`     | local · `127.0.0.1:22204/isr/`                               |

Benchmark URLs (`BENCH_PATHS`): `/`, `/jams/winter-echoes-2027/`,
`/jams/winter-echoes-2027/entries/23/`, `/jams/winter-echoes-2027/leaderboard/`,
`/jams/tiny-worlds-2027/entries/1/`, `/search/?q=a`.
