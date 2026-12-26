/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Der Client ruft /api relativ auf, Vite leitet das beim Entwickeln an den Server weiter.
const apiTarget = process.env.API_PROXY_TARGET ?? `http://localhost:${process.env.PORT ?? 3000}`;
const proxy = { '/api': { target: apiTarget } };

export default defineConfig({
  plugins: [react()],
  // strictPort: lieber abbrechen als still auf 5174 ausweichen (Anleitung und Server erwarten 5173).
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 4173, proxy },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/main.tsx', 'src/**/*.d.ts', 'src/**/*.test.{ts,tsx}', 'src/test-setup.ts'],
      reporter: ['text-summary', 'text'],
      // Q-WA-3
      thresholds: { lines: 60, statements: 60, functions: 60, branches: 60 },
    },
  },
});
