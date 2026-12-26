/** Alle Prüf-Bausteine für die Router, je App einmal erzeugt. */
import type { RequestHandler } from 'express';
import type { Config } from '../config.js';
import type { Db } from '../db/database.js';
import { requireAdmin, requireAuth, requireWg } from './auth.js';
import { createLimits } from './rateLimit.js';

export interface Guards {
  requireAuth: RequestHandler;
  requireWg: RequestHandler;
  requireAdmin: RequestHandler;
  limits: ReturnType<typeof createLimits>;
}

export function createGuards(deps: { db: Db; config: Config; now: () => Date }): Guards {
  return {
    requireAuth: requireAuth(deps),
    requireWg: requireWg(deps.db),
    requireAdmin,
    limits: createLimits(deps.config),
  };
}
