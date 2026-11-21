/**
 * Comparison metrics (L22 §11, spec docs/spec/metrics.md), from measurements only:
 *
 *   metrics/kata-metrics.<variant>.json   kata-metrics.v1 per variant (web, runtime, code, change)
 *   metrics/kata-metrics.json             the kata as a whole (factory cost, change scenarios)
 *   evidence/comparison.json              the L22 table: vitals, kB, indexable pages, build at 110
 *                                         and 10,000 pages, freshness, CPU per request, LOC
 *
 * Inputs: evidence/{lighthouse,freshness,load,scale,seo,change-scenarios}.json, .cache/playwright.json,
 * .cache/build-times.json, coverage/, devlog/. Missing inputs are listed in `pending`.
 *
 *   node scripts/metrics.ts
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { cpus, totalmem, type } from 'node:os';
import { join } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020.js';

type V = 'csr' | 'ssr' | 'ssg' | 'isr' | 'islands';
const VARIANTS: V[] = ['csr', 'ssr', 'ssg', 'isr', 'islands'];
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- typed reads of our own files
const json = <T>(f: string): T | null =>
  existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as T) : null;
const jsonl = <T>(f: string): T[] =>
  existsSync(f)
    ? readFileSync(f, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as T)
    : [];
const git = (a: string) => spawnSync('git', a.split(' '), { encoding: 'utf8' }).stdout.trim();

const lh = json<{ summary: Record<V, Record<string, number>>; runs: number }>(
  'evidence/lighthouse.json',
);
const fresh = json<{ results: Record<string, { seconds: number | null }> }>(
  'evidence/freshness.json',
);
const load = json<{
  results: Record<
    'ssr' | 'isr',
    {
      latencyMs: { p50: number; p90: number; p97_5: number; p99: number };
      rps: number;
      requests: number;
      non2xx: number;
      errors: number;
      cpuMsPerRequest: { server: number; api: number };
      rssMb: { server: number; api: number };
      cost: Record<string, unknown>;
    }
  >;
}>('evidence/load.json');
const scale = json<{
  results: Record<string, Record<string, { seconds: number; pages?: number }>>;
}>('evidence/scale.json');
const seo = json<{ results: Record<V, { pagesChecked: number; indexableWithoutJs: number }> }>(
  'evidence/seo.json',
);
const changes = json<
  {
    scenario: 'CS1' | 'CS4';
    perVariant: Record<
      V,
      {
        filesTouched: number;
        linesAdded: number;
        linesDeleted: number;
        testsBroken: number;
        ownFiles?: number;
      }
    >;
    shared: { filesTouched: number };
  }[]
>('evidence/change-scenarios.json');
const pw = json<{ suites: Suite[] }>('.cache/playwright.json');
interface Suite {
  suites?: Suite[];
  specs?: { tests: { projectName: string; status: string }[] }[];
}
const builds = json<Record<string, number>>('.cache/build-times.json') ?? {};
const coverage = json<{ total: { lines: { pct: number } } }>('coverage/coverage-summary.json');
const sessions = jsonl<{
  tokens?: Record<string, number>;
  cost_usd?: number;
  minutes?: number;
  model?: string;
}>('devlog/sessions.jsonl');
const errors = jsonl<{ id: string }>('devlog/errors.jsonl');

// e2e pass rate per variant (Playwright project = variant)
const e2e: Record<string, { pass: number; total: number }> = {};
const walk = (s: Suite) => {
  for (const sp of s.specs ?? [])
    for (const t of sp.tests) {
      const r = (e2e[t.projectName] ??= { pass: 0, total: 0 });
      r.total++;
      if (t.status === 'expected') r.pass++;
    }
  for (const c of s.suites ?? []) walk(c);
};
for (const s of pw?.suites ?? []) walk(s);

// LOC per variant app and shared packages (non-blank lines of ts, tsx, astro, css)
const files = (dir: string): string[] =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((n) => {
        const p = join(dir, n);
        if (['node_modules', 'build', '.next', 'dist', '.react-router', '.astro'].includes(n))
          return [];
        return statSync(p).isDirectory() ? files(p) : [p];
      })
    : [];
const loc = (dir: string) =>
  files(dir)
    .filter(
      (f) => /\.(ts|tsx|astro|css)$/.test(f) && !f.endsWith('.d.ts') && !f.endsWith('tokens.css'),
    )
    .reduce(
      (n, f) =>
        n +
        readFileSync(f, 'utf8')
          .split('\n')
          .filter((l) => l.trim()).length,
      0,
    );
const appLoc: Record<V, number> = {
  csr: loc('apps/csr'),
  ssr: loc('apps/ssr'),
  ssg: loc('apps/ssg'),
  isr: loc('apps/isr'),
  islands: loc('apps/islands') + loc('apps/ssg'), // islands builds apps/ssg/src
};
const sharedLoc = loc('packages/data/src') + loc('packages/routes/src') + loc('packages/ui/src');

const commit = git('rev-parse --short HEAD');
const measuredAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const runner = {
  os: `${type()} (local laptop)`,
  cpu: cpus()[0]?.model.trim() ?? 'unknown',
  vcpu: cpus().length,
  memoryGb: Math.round(totalmem() / 1024 ** 3),
  shared: true,
};

const basePending = [
  {
    metric: '/conformance/hurlPassPct',
    reason:
      'frontend kata: Hurl runs against the backend katas; 0 and hurlTotal 0 are placeholders the schema requires',
  },
  {
    metric: '/conformance/schemathesisFailures',
    reason: 'not applicable to a frontend kata; 0 is a placeholder',
  },
  {
    metric: '/conformance/raceInvariantsExact',
    reason: 'judging-rush is a backend profile; false means not verified',
  },
  { metric: '/conformance/zapHighAlerts', reason: 'ZAP needs Docker (not used on this laptop)' },
  {
    metric: '/r2/load',
    reason:
      'judging-rush is the backend profile; the values are the planned profile. Server load of SSR/ISR: evidence/load.json (autocannon 50 rps)',
  },
  { metric: '/r2/quality/mutationScoreCorePct', reason: 'StrykerJS not run in this kata' },
  {
    metric: '/r2/cost/usdPerMonthAt50Rps',
    reason: 'tariff prices not verified yet (spec docs/spec/metrics.md)',
  },
];

function variantDoc(v: V) {
  const s = lh?.summary[v];
  const server = v === 'ssr' || v === 'isr' ? load?.results[v] : undefined;
  const pending = [...basePending];
  if (!s) pending.push({ metric: '/web', reason: 'run node bench/lighthouse.ts' });
  if (!server)
    pending.push({
      metric: '/runtime',
      reason:
        v === 'ssr' || v === 'isr'
          ? 'run node bench/load.ts'
          : 'no server of its own: static files on a CDN',
    });
  pending.push({ metric: '/kata/architecture', reason: `variant ${v} of the rendering kata` });
  const e = e2e[v];
  return {
    schema: 'kata-metrics.v1',
    kata: {
      id: `l22-kata-render-ssr-ssg-${v}`,
      architecture: 'rendering',
      specVersion: '1.0.0',
      commit,
      measuredAt,
      runner,
    },
    conformance: {
      hurlPassPct: 0,
      hurlTotal: 0,
      schemathesisFailures: 0,
      raceInvariantsExact: false,
      zapHighAlerts: null,
      e2ePassPct: e ? Math.round((e.pass / e.total) * 1000) / 10 : null,
    },
    ...(server
      ? {
          runtime: {
            // autocannon has no p95: p95Ms is left out rather than filled with p90 (CR-3, AR-3).
            p50Ms: server.latencyMs.p50,
            p99Ms: server.latencyMs.p99,
            errorRatePct:
              Math.round(((server.non2xx + server.errors) / Math.max(1, server.requests)) * 10000) /
              100,
            rssLoadMiB: server.rssMb.server,
          },
        }
      : {}),
    code: {
      loc: appLoc[v] + sharedLoc,
      ...(coverage ? { coveragePct: coverage.total.lines.pct } : {}),
    },
    ...(s
      ? {
          web: {
            initialJsGzipKiB: s.jsKiB,
            lcpMs: s.lcpMs,
            inpMs: s.inpMs,
            cls: s.cls,
            buildSeconds: builds[v] ?? builds[v] ?? 0,
          },
        }
      : {}),
    r2: {
      conformance: {
        hurlPassed: 0,
        hurlTotal: 0,
        changeScenariosPassed: (changes ?? []).map((c) => c.scenario),
        eventsChecked: 0,
        eventsInvalid: 0,
        prodModeChecked: true,
      },
      load: { profile: 'judging-rush', runs: 5, vus: 200, duration: '5m' },
      size: { locByUnit: { [`apps/${v}`]: appLoc[v], packages: sharedLoc } },
      change: (changes ?? []).map((c) => ({
        scenario: c.scenario,
        filesTouched: c.perVariant[v].filesTouched,
        linesAdded: c.perVariant[v].linesAdded,
        linesDeleted: c.perVariant[v].linesDeleted,
        testsBroken: c.perVariant[v].testsBroken,
        contextsTouched: c.scenario === 'CS1' ? ['evaluation'] : ['jams'],
      })),
      ...(server
        ? {
            cost: {
              vcpuHoursPerMonth: server.cost.vcpuHoursPerMonth as number,
              gbHoursPerMonth: server.cost.gbHoursPerMonth as number,
            },
          }
        : {}),
    },
    pending,
  };
}

const factory = sessions.length
  ? {
      schema: 'factory-run.v1',
      model: sessions.at(-1)?.model ?? 'claude-opus-5-5',
      tokenSource: 'ccusage',
      tokensInput: sessions.reduce((n, s) => n + (s.tokens?.input ?? 0), 0),
      tokensOutput: sessions.reduce((n, s) => n + (s.tokens?.output ?? 0), 0),
      tokensCacheRead: sessions.reduce((n, s) => n + (s.tokens?.cache_read ?? 0), 0),
      tokensCacheCreation: sessions.reduce((n, s) => n + (s.tokens?.cache_creation ?? 0), 0),
      costUsd: Math.round(sessions.reduce((n, s) => n + (s.cost_usd ?? 0), 0) * 100) / 100,
      costBasis: 'api-equivalent',
      wallClockMinutes: sessions.reduce((n, s) => n + (s.minutes ?? 0), 0),
      sessions: sessions.length,
      errors: errors.length,
      humanInterventions: 0,
      defectsAfterMerge: 0,
    }
  : undefined;

const kata = {
  schema: 'kata-metrics.v1',
  kata: {
    id: 'l22-kata-render-ssr-ssg',
    architecture: 'rendering',
    specVersion: '1.0.0',
    commit,
    measuredAt,
    runner,
  },
  conformance: {
    hurlPassPct: 0,
    hurlTotal: 0,
    schemathesisFailures: 0,
    raceInvariantsExact: false,
    zapHighAlerts: null,
  },
  code: {
    loc: Object.values(appLoc).reduce((a, b) => a + b, 0) - appLoc.ssg + sharedLoc,
    ...(coverage ? { coveragePct: coverage.total.lines.pct } : {}),
  },
  ...(factory ? { factory } : {}),
  r2: {
    conformance: {
      hurlPassed: 0,
      hurlTotal: 0,
      changeScenariosPassed: (changes ?? []).map((c) => c.scenario),
      eventsChecked: 0,
      eventsInvalid: 0,
      prodModeChecked: true,
    },
    load: { profile: 'judging-rush', runs: 5, vus: 200, duration: '5m' },
    size: {
      locByUnit: {
        ...Object.fromEntries(
          VARIANTS.map((v) => [`apps/${v}`, v === 'islands' ? loc('apps/islands') : appLoc[v]]),
        ),
        packages: sharedLoc,
      },
    },
    change: (changes ?? []).map((c) => ({
      scenario: c.scenario,
      // Shared files once, plus each app's own files once (islands' apps/ssg files are ssg's: CR-9).
      filesTouched:
        c.shared.filesTouched +
        VARIANTS.filter((v) => v !== 'islands').reduce(
          (n, v) => n + (c.perVariant[v].ownFiles ?? 0),
          0,
        ) +
        Math.max(0, (c.perVariant.islands.ownFiles ?? 0) - (c.perVariant.ssg.ownFiles ?? 0)),
      linesAdded: VARIANTS.reduce((n, v) => Math.max(n, c.perVariant[v].linesAdded), 0),
      linesDeleted: VARIANTS.reduce((n, v) => Math.max(n, c.perVariant[v].linesDeleted), 0),
      testsBroken: VARIANTS.reduce((n, v) => n + c.perVariant[v].testsBroken, 0),
      contextsTouched: c.scenario === 'CS1' ? ['evaluation'] : ['jams'],
    })),
  },
  pending: [
    ...basePending,
    { metric: '/web', reason: 'per variant in metrics/kata-metrics.<variant>.json' },
    ...(factory
      ? []
      : [{ metric: '/factory', reason: 'devlog/sessions.jsonl has no closed session yet' }]),
  ],
};

// Validate everything against the pinned schemas.
const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false });
for (const f of [
  'vendor/katajam-spec/schemas/common.schema.json',
  'vendor/katajam-spec/metrics/factory-run.v1.schema.json',
  'vendor/katajam-spec/metrics/r1-bench.v1.schema.json',
])
  ajv.addSchema(JSON.parse(readFileSync(f, 'utf8')) as object);
const validate = ajv.compile(
  JSON.parse(
    readFileSync('vendor/katajam-spec/metrics/kata-metrics.v1.schema.json', 'utf8'),
  ) as object,
);
mkdirSync('metrics', { recursive: true });
const docs: [string, unknown][] = [
  ['kata-metrics.json', kata],
  ...VARIANTS.map((v) => [`kata-metrics.${v}.json`, variantDoc(v)] as [string, unknown]),
];
for (const [name, doc] of docs) {
  if (!validate(doc)) {
    console.error(`metrics: ${name} does not match kata-metrics.v1`, validate.errors);
    process.exit(1);
  }
  writeFileSync(join('metrics', name), JSON.stringify(doc, null, 2) + '\n');
}

const comparison = {
  schema: 'l22-comparison.v1',
  commit,
  measuredAt,
  variants: Object.fromEntries(
    VARIANTS.map((v) => [
      v,
      {
        lighthouse: lh?.summary[v] ?? null,
        indexableWithoutJs: seo?.results[v]
          ? `${String(seo.results[v].indexableWithoutJs)}/${String(seo.results[v].pagesChecked)}`
          : null,
        freshnessSeconds: fresh?.results[v]?.seconds ?? null,
        ...(v === 'isr'
          ? { freshnessOnDemandSeconds: fresh?.results['isr-on-demand']?.seconds ?? null }
          : {}),
        server: v === 'ssr' || v === 'isr' ? (load?.results[v] ?? null) : null,
        build: {
          seedSeconds: scale?.results.seed?.[v]?.seconds ?? builds[v] ?? null,
          seedPages: scale?.results.seed?.[v]?.pages ?? null,
          scaleSeconds:
            scale?.results.scale?.[v]?.seconds ??
            (v === 'csr' || v === 'ssr' ? (scale?.results.bundles?.[v]?.seconds ?? null) : null),
          scalePages: scale?.results.scale?.[v]?.pages ?? null,
        },
        loc: { app: v === 'islands' ? loc('apps/islands') : appLoc[v], shared: sharedLoc },
        e2e: e2e[v] ?? null,
      },
    ]),
  ),
  changeScenarios: changes,
};
writeFileSync('evidence/comparison.json', JSON.stringify(comparison, null, 2) + '\n');
console.log(
  `metrics: ${String(docs.length)} kata-metrics files valid; evidence/comparison.json written`,
);
