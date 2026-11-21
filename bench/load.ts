/**
 * Server cost (L22 §9, §11): 50 requests per second for LOAD_SECONDS (default 120) on the six
 * benchmark URLs of the two variants that have a server, SSR and ISR, with autocannon (the role
 * of k6 in the sheet; k6 is a downloaded binary and this run uses only npm packages). Measures
 * latency percentiles, errors, and CPU time per request of the variant's server and of the API
 * (L13) behind it, read from the operating system before and after; then the common cost formula
 * (spec docs/spec/metrics.md) with the tariff left pending until prices are verified.
 *
 *   node bench/load.ts   → evidence/load.json
 */
import { execFileSync } from 'node:child_process';
import autocannon from 'autocannon';
import { BENCH_PATHS } from '../packages/routes/src/index.ts';
import { runner, sleep, startStack, VARIANT_URLS, writeEvidence } from './common.ts';

const SECONDS = Number(process.env.LOAD_SECONDS ?? 120);
const RATE = 50;
const PORTS = { ssr: 22203, isr: 22204, api: 22201 } as const;

/** CPU seconds and working set of the process listening on a port, plus its descendants. */
function usage(port: number): { cpuS: number; rssMb: number } {
  const ps = [
    `$pid0 = (Get-NetTCPConnection -LocalPort ${String(port)} -State Listen | Select-Object -First 1).OwningProcess`,
    '$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId',
    '$ids = @($pid0); $i = 0',
    'while ($i -lt $ids.Count) { $ids += @($all | Where-Object { $_.ParentProcessId -eq $ids[$i] } | ForEach-Object { $_.ProcessId }); $i++ }',
    '$p = Get-Process -Id $ids -ErrorAction SilentlyContinue',
    '$cpu = ($p | ForEach-Object { $_.TotalProcessorTime.TotalSeconds } | Measure-Object -Sum).Sum',
    '$ws = ($p | Measure-Object WorkingSet64 -Sum).Sum',
    // Invariant culture: a Spanish Windows prints decimal commas (devlog E018).
    "[string]::Format([cultureinfo]::InvariantCulture, '{0} {1}', $cpu, $ws)",
  ].join('; ');
  const out = execFileSync('powershell', ['-NoProfile', '-Command', ps], {
    encoding: 'utf8',
  }).trim();
  const [cpu, ws] = out.split(' ');
  return { cpuS: Number(cpu), rssMb: Math.round(Number(ws) / 1024 / 1024) };
}

const ceil4 = (x: number) => Math.ceil(x * 4) / 4;
const stack = await startStack();
const results: Record<string, unknown> = {};
try {
  for (const v of ['ssr', 'isr'] as const) {
    const origin = VARIANT_URLS[v];
    // Warm: every URL once (ISR fills its cache, SSR loads its modules).
    for (const p of BENCH_PATHS) await (await fetch(`${origin}${p}`)).text();
    await sleep(1000);
    const before = { server: usage(PORTS[v]), api: usage(PORTS.api) };
    const r = await autocannon({
      url: origin,
      // Enough connections that the client never caps the rate (SSR at ~350 ms needs >17).
      connections: 50,
      overallRate: RATE,
      duration: SECONDS,
      requests: BENCH_PATHS.map((p) => ({ method: 'GET' as const, path: `/${v}${p}` })),
    });
    const after = { server: usage(PORTS[v]), api: usage(PORTS.api) };
    const total = r.requests.total;
    const serverCpu = after.server.cpuS - before.server.cpuS;
    const apiCpu = after.api.cpuS - before.api.cpuS;
    // Cores needed for 50 rps from the CPU time per request: valid also when the variant could
    // not reach 50 rps (SSR saturates its API first; devlog E020).
    const vcpu = ((serverCpu + apiCpu) / total) * RATE;
    const gb = (after.server.rssMb + after.api.rssMb) / 1024;
    results[v] = {
      rps: Math.round(r.requests.average * 10) / 10,
      requests: total,
      non2xx: r.non2xx,
      errors: r.errors + r.timeouts,
      // autocannon's percentiles: p50, p90, p97.5, p99 (no p95).
      latencyMs: {
        p50: r.latency.p50,
        p90: r.latency.p90,
        p97_5: r.latency.p97_5,
        p99: r.latency.p99,
        max: r.latency.max,
      },
      cpuMsPerRequest: {
        server: Math.round(((serverCpu * 1000) / total) * 100) / 100,
        api: Math.round(((apiCpu * 1000) / total) * 100) / 100,
      },
      rssMb: { server: after.server.rssMb, api: after.api.rssMb },
      cost: {
        vcpuNeeded: ceil4(vcpu),
        gbNeeded: ceil4(gb),
        vcpuHoursPerMonth: ceil4(vcpu) * 730,
        gbHoursPerMonth: ceil4(gb) * 730,
        usdPerMonthAt50Rps: null,
        tariff:
          'pending: prices to be verified on the provider page before the comparison run (spec docs/spec/metrics.md)',
      },
    };
    console.log(`load ${v}: ${JSON.stringify(results[v])}`);
  }
} finally {
  stack.stop();
}

writeEvidence('load', {
  schema: 'l22-load.v1',
  measuredAt: new Date().toISOString(),
  profile: {
    tool: 'autocannon 9',
    rate: RATE,
    seconds: SECONDS,
    connections: 50,
    urls: BENCH_PATHS,
  },
  runner: runner(),
  note: 'Static variants (csr, ssg, islands) have no server of their own: their cost is the CDN.',
  results,
});
