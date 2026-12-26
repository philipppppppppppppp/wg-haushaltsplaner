import { existsSync } from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Config } from './config.js';
import type { Db } from './db/database.js';
import { healthRouter } from './features/health/routes.js';
import { apiNotFound, errorHandler } from './lib/errors.js';
import type { Logger } from './lib/logger.js';

export interface AppDeps {
  db: Db;
  config: Config;
  logger: Logger;
  /** Injizierbare Uhr, damit Tests feste Zeitpunkte setzen können. */
  now: () => Date;
}

/** Liefert den gebauten Client aus. Unbekannte Seitenpfade bekommen index.html (SPA). */
function serveClient(app: Express, dir: string): void {
  if (!existsSync(path.join(dir, 'index.html'))) return;
  app.use(express.static(dir, { index: false }));
  app.get(/^(?!\/(api|assets)(\/|$))/, (_req, res) => {
    res.sendFile('index.html', { root: dir });
  });
}

export function createApp(deps: AppDeps): Express {
  const { config, logger } = deps;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(
    helmet({
      // upgrade-insecure-requests würde Tests im lokalen Netz über http verhindern.
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Feature-Router hier einhängen, immer vor apiNotFound.
  app.use('/api/health', healthRouter());
  app.use('/api', apiNotFound);

  serveClient(app, config.clientDist);
  app.use(errorHandler(logger));
  return app;
}
