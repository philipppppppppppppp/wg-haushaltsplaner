import { existsSync } from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { Router, type Express } from 'express';
import type { Config } from './config.js';
import type { Db } from './db/database.js';
import { anwesenheitRouter } from './features/anwesenheit/routes.js';
import { aufteilungRouter } from './features/aufteilung/routes.js';
import { authRouter } from './features/auth/routes.js';
import { datenschutzRouter } from './features/datenschutz/routes.js';
import { duellRouter } from './features/duell/routes.js';
import { einkaufRouter } from './features/einkauf/routes.js';
import { healthRouter } from './features/health/routes.js';
import { haushaltsplanRouter } from './features/haushaltsplan/routes.js';
import { kostenRouter } from './features/kosten/routes.js';
import { tauschRouter } from './features/tausch/routes.js';
import { wgRouter } from './features/wg/routes.js';
import { apiNotFound, errorHandler } from './lib/errors.js';
import type { Logger } from './lib/logger.js';
import { cors } from './middleware/cors.js';
import { csrfProtection } from './middleware/csrf.js';
import { createGuards, type Guards } from './middleware/guards.js';
import { noStore, securityHeaders } from './middleware/headers.js';
import { overviewRouter } from './overview/routes.js';

export interface AppDeps {
  db: Db;
  config: Config;
  logger: Logger;
  /** Injizierbare Uhr, damit Tests feste Zeitpunkte setzen können. */
  now: () => Date;
}

export type MountRoutes = (api: Router, guards: Guards, deps: AppDeps) => void;

/** Feature-Router hier einhängen. Alles unter `api` liegt unter /api. */
export const mountFeatureRoutes: MountRoutes = (api, guards, deps) => {
  api.use('/health', healthRouter());
  api.use('/auth', authRouter(deps, guards));
  api.use('/wg', wgRouter(deps, guards));
  api.use(haushaltsplanRouter(deps, guards)); // /tasks und /completions
  api.use('/swaps', tauschRouter(deps, guards));
  api.use('/duels', duellRouter(deps, guards));
  api.use(kostenRouter(deps, guards)); // /expenses und /expense-stats
  api.use('/settlement', aufteilungRouter(deps, guards));
  api.use('/shopping', einkaufRouter(deps, guards));
  api.use('/absences', anwesenheitRouter(deps, guards));
  api.use('/account', datenschutzRouter(deps, guards));
  api.use('/overview', overviewRouter(deps, guards));
};

/** Liefert den gebauten Client aus. Unbekannte Seitenpfade bekommen index.html (SPA). */
function serveClient(app: Express, dir: string): void {
  if (!existsSync(path.join(dir, 'index.html'))) return;
  app.use(express.static(dir, { index: false }));
  app.get(/^(?!\/(api|assets)(\/|$))/, (_req, res) => {
    res.sendFile('index.html', { root: dir });
  });
}

/** `mount` ersetzen nur Tests. */
export function createApp(deps: AppDeps, mount: MountRoutes = mountFeatureRoutes): Express {
  const { config, logger } = deps;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(securityHeaders(config));

  // Reihenfolge zählt: CORS vor der Grenze (die App muss 429 lesen können), Prüfungen vor Routen.
  const guards = createGuards(deps);
  app.use('/api', noStore, cors(config.corsOrigins), guards.limits.api);
  app.use('/api', cookieParser(), csrfProtection(config), express.json({ limit: '100kb' }));
  const api = Router();
  mount(api, guards, deps);
  app.use('/api', api, apiNotFound);

  serveClient(app, config.clientDist);
  app.use(errorHandler(logger));
  return app;
}
