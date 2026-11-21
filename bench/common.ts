/** Shared by the benchmarks: the local stack, URLs per variant, medians, evidence files. */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, totalmem, type } from 'node:os';
import { killTree } from '../scripts/proc.ts';

export const VARIANT_URLS = {
  csr: 'http://127.0.0.1:22202/csr',
  ssr: 'http://127.0.0.1:22203/ssr',
  ssg: 'http://127.0.0.1:22202/ssg',
  isr: 'http://127.0.0.1:22204/isr',
  islands: 'http://127.0.0.1:22202/islands',
} as const;
export type V = keyof typeof VARIANT_URLS;
export const VARIANTS = Object.keys(VARIANT_URLS) as V[];
export const API = 'http://127.0.0.1:22201';

/** Starts scripts/stack.ts (fresh, seeded L13 and every server) and resolves when it is ready. */
export async function startStack(): Promise<{ stop: () => void; child: ChildProcess }> {
  const child = spawn(process.execPath, ['scripts/stack.ts'], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise<void>((resolve, reject) => {
    child.stdout.on('data', (d: Buffer) => {
      if (d.toString().includes('stack ready')) resolve();
    });
    child.on('exit', (code) => {
      reject(new Error(`stack exited with ${String(code)}`));
    });
  });
  return {
    child,
    stop: () => {
      killTree(child);
    },
  };
}

export function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return NaN;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? (s[m] ?? NaN) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
}

export const runner = () => ({
  os: `${type()} (local laptop)`,
  cpu: cpus()[0]?.model.trim() ?? 'unknown',
  vcpu: cpus().length,
  memoryGb: Math.round(totalmem() / 1024 ** 3),
  shared: true,
});

export function writeEvidence(name: string, data: unknown): void {
  mkdirSync('evidence', { recursive: true });
  writeFileSync(`evidence/${name}.json`, JSON.stringify(data, null, 2) + '\n');
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Executable hostile markup in built HTML: `<script>alert` or an `<img … onerror=` tag outside
 * quoted attribute values. Inside a double-quoted attribute (quotes escaped) `<script>` is inert
 * text, so attribute values are removed before looking.
 */
export function hostileMarkup(html: string): boolean {
  const outsideAttributes = html.replace(/="[^"]*"/g, '=""');
  return /<script>alert|<img src=x onerror=/.test(outsideAttributes);
}
