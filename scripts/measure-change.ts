/**
 * Cost of the gallery change scenarios (CS1, CS4; sheet §11) per variant, from git: the diff
 * between the tags csN-before and csN-after (each change was a branch merged with --no-ff).
 *
 *   own     files under the variant's app (islands builds apps/ssg/src, so apps/ssg counts for it)
 *   shared  packages/ (data, routes, ui, tokens), e2e/, tests/: every variant depends on them;
 *           data/ (the snapshot) is listed as regenerated, its lines are generated, not code
 *
 * perVariant = own + shared (what a change of that variant touches); tests broken per variant come
 * from the commit trailer `Tests-Broken: ssg=0 islands=0 csr=0 ssr=0 isr=0`, written when the
 * existing suites were run on the change before fixing them. → evidence/change-scenarios.json
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

type V = 'csr' | 'ssr' | 'ssg' | 'isr' | 'islands';
const VARIANTS: V[] = ['csr', 'ssr', 'ssg', 'isr', 'islands'];
const OWN: Record<V, string[]> = {
  csr: ['apps/csr/'],
  ssr: ['apps/ssr/'],
  ssg: ['apps/ssg/'],
  isr: ['apps/isr/'],
  islands: ['apps/islands/', 'apps/ssg/'],
};
const SHARED = ['packages/', 'e2e/', 'tests/'];
/** Generated data (the snapshot dump): reported as regenerated, its lines are not code. */
const GENERATED = /^data\//;
const IGNORED = /^(devlog|evidence|metrics|docs|coverage)\/|\.png$/;

const git = (args: string[]) => {
  const r = spawnSync('git', args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};

const out = (['CS1', 'CS4'] as const).map((cs) => {
  const tag = cs.toLowerCase();
  const rows = git(['diff', '--numstat', `${tag}-before`, `${tag}-after`])
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      const [a, d, f] = l.split('\t');
      return { file: f ?? '', added: Number(a), deleted: Number(d) };
    })
    .filter((r) => !IGNORED.test(r.file));
  const regenerated = rows.filter((r) => GENERATED.test(r.file)).map((r) => r.file);
  const code = rows.filter((r) => !GENERATED.test(r.file));
  const body = git(['log', '-1', '--format=%B', `${tag}-after`]);
  const trailer =
    body
      .split('\n')
      .find((l) => l.startsWith('Tests-Broken: '))
      ?.slice(14) ?? '';
  const broken = Object.fromEntries(
    trailer
      .split(/\s+/)
      .filter(Boolean)
      .map((kv) => kv.split('='))
      .map(([k, v]) => [k, Number(v)]),
  ) as Partial<Record<V, number>>;
  const shared = code.filter((r) => SHARED.some((p) => r.file.startsWith(p)));
  const sum = (xs: typeof rows) => ({
    filesTouched: xs.length,
    linesAdded: xs.reduce((n, r) => n + r.added, 0),
    linesDeleted: xs.reduce((n, r) => n + r.deleted, 0),
  });
  return {
    scenario: cs,
    before: git(['rev-list', '-n', '1', `${tag}-before`]).slice(0, 7),
    after: git(['rev-list', '-n', '1', `${tag}-after`]).slice(0, 7),
    shared: sum(shared),
    regenerated,
    perVariant: Object.fromEntries(
      VARIANTS.map((v) => {
        const own = code.filter((r) => OWN[v].some((p) => r.file.startsWith(p)));
        return [
          v,
          { ...sum([...own, ...shared]), ownFiles: own.length, testsBroken: broken[v] ?? 0 },
        ];
      }),
    ),
    files: rows,
  };
});
writeFileSync('evidence/change-scenarios.json', JSON.stringify(out, null, 2) + '\n');
for (const c of out)
  console.log(
    `${c.scenario}: shared ${String(c.shared.filesTouched)} files; own files per variant ${VARIANTS.map((v) => `${v}=${String(c.perVariant[v]?.ownFiles ?? 0)}`).join(' ')}`,
  );
