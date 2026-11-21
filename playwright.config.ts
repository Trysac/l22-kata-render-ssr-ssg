import { defineConfig, devices } from '@playwright/test';

/**
 * One project per variant, the same specs and URL list (L22 §5, §7), against the local stack
 * (scripts/stack.ts: L13 seeded, static variants, SSR and ISR servers). One worker.
 */
export const BASES = {
  ssg: 'http://127.0.0.1:22202/ssg/',
  islands: 'http://127.0.0.1:22202/islands/',
  csr: 'http://127.0.0.1:22202/csr/',
  ssr: 'http://127.0.0.1:22203/ssr/',
  isr: 'http://127.0.0.1:22204/isr/',
} as const;

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 60_000,
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  // One baseline per page for every variant: the same pixels, or a failure (L22 §3: ≤ 1 %).
  snapshotPathTemplate: 'e2e/__screenshots__/{arg}{ext}',
  reporter: [['list'], ['json', { outputFile: '.cache/playwright.json' }]],
  use: { ...devices['Desktop Chrome'], locale: 'en-GB', timezoneId: 'UTC' },
  webServer: {
    command: 'node scripts/stack.ts',
    url: `${BASES.isr}`,
    reuseExistingServer: true,
    timeout: 180_000,
  },
  projects: (Object.keys(BASES) as (keyof typeof BASES)[]).map((name) => ({
    name,
    use: { baseURL: BASES[name] },
  })),
});
