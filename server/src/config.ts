import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const here = path.dirname(fileURLToPath(import.meta.url));

const VITE_ORIGIN = 'http://localhost:5173';

/** Origins der nativen App (Capacitor) und des Vite-Entwicklungsservers. */
const DEFAULT_CORS_ORIGINS = [
  'capacitor://localhost',
  'http://localhost',
  'https://localhost',
  VITE_ORIGIN,
];

const list = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean),
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  DB_PATH: z.string().default(path.join(here, '..', 'data', 'wg.db')),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  CLIENT_DIST: z.string().default(path.join(here, '..', '..', 'client', 'dist')),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  CORS_ORIGINS: list,
  RATE_LIMIT_DISABLED: z.enum(['true', 'false']).default('false'),
  GOOGLE_CLIENT_IDS: list,
  APPLE_CLIENT_IDS: list,
});

export type Config = ReturnType<typeof loadConfig>;

/** Liest und prüft die Umgebungsvariablen. Leere Werte zählen als nicht gesetzt. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const set = Object.fromEntries(Object.entries(env).filter(([, value]) => value?.trim()));
  const result = envSchema.safeParse(set);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Ungültige Konfiguration (siehe server/.env.example). ${problems.join('; ')}`);
  }
  const e = result.data;
  const isProduction = e.NODE_ENV === 'production';
  return {
    isProduction,
    host: e.HOST,
    port: e.PORT,
    dbPath: e.DB_PATH === ':memory:' ? e.DB_PATH : path.resolve(e.DB_PATH),
    logLevel: e.LOG_LEVEL,
    clientDist: path.resolve(e.CLIENT_DIST),
    trustProxy: e.TRUST_PROXY,
    cookieSecure: e.COOKIE_SECURE ? e.COOKIE_SECURE === 'true' : isProduction,
    corsOrigins: [...new Set([...DEFAULT_CORS_ORIGINS, ...e.CORS_ORIGINS])],
    // Für Cookies gelten die Ursprünge der nativen App nicht (Login-Konzept Abschnitt 4).
    cookieOrigins: [VITE_ORIGIN, ...e.CORS_ORIGINS],
    // Die Versuchsgrenzen lassen sich nur in Tests abschalten (E2E).
    rateLimitDisabled: e.NODE_ENV === 'test' && e.RATE_LIMIT_DISABLED === 'true',
    googleClientIds: e.GOOGLE_CLIENT_IDS,
    appleClientIds: e.APPLE_CLIENT_IDS,
  };
}
