import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Nur Startdateien ohne eigene Logik und Testhilfen sind ausgenommen.
      exclude: ['src/index.ts', 'src/db/*-cli.ts', 'src/**/*.test.ts', 'src/test/**'],
      reporter: ['text-summary', 'text'],
      // Q-WA-3
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
