import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}', 'packages/**/*.test.ts'],
    environment: 'node',
    maxWorkers: 2,
    coverage: {
      provider: 'v8',
      // The shared logic every variant runs (data, routes, the UI components). The variants'
      // own wiring is covered by the e2e flows on all five.
      include: [
        'packages/data/src/index.ts',
        'packages/data/src/scale.ts',
        'packages/routes/src/index.ts',
        'packages/ui/src/index.tsx',
        'packages/tokens/src/contrast.ts',
      ],
      exclude: ['**/*.test.ts'],
      reporter: ['text', 'text-summary', 'json-summary'],
      reportsDirectory: 'coverage',
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
});
