/** CSRF-Schutz nach Login-Konzept Abschnitt 4 (AK-A-3d). */
import type { Request, RequestHandler } from 'express';
import type { Config } from '../config.js';
import { AppError } from '../lib/errors.js';
import { sessionCookie } from './transport.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function originAllowed(req: Request, origins: readonly string[]): boolean {
  const origin = req.get('origin');
  if (origin === undefined || origins.includes(origin)) return true;
  return URL.canParse(origin) && new URL(origin).host === req.host;
}

function forged(req: Request, config: Config): boolean {
  if (SAFE_METHODS.has(req.method)) return false;
  // Nur „Bearer“: eine vom Browser selbst mitgeschickte Basic-Anmeldung befreit nicht.
  if (/^Bearer /i.test(req.get('authorization') ?? '')) return false;
  if (!['web', 'native'].includes(req.get('x-wg-client') ?? '')) return true;
  return sessionCookie(req, config) !== undefined && !originAllowed(req, config.cookieOrigins);
}

export function csrfProtection(config: Config): RequestHandler {
  return (req, _res, next) => {
    if (forged(req, config)) {
      throw new AppError(
        403,
        'CSRF',
        'Diese Anfrage wurde aus Sicherheitsgründen abgelehnt. Lade die Seite neu und versuche es noch einmal.',
      );
    }
    next();
  };
}
