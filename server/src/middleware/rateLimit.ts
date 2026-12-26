/** Versuchsgrenzen nach Login-Konzept Abschnitt 7 (AK-A-1f, AK-A-7b). */
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Config } from '../config.js';
import { normalizeEmail } from '../lib/email.js';
import { AppError } from '../lib/errors.js';
import { currentUser } from './auth.js';

const MINUTE = 60_000;
const QUARTER = 15 * MINUTE;
const HOUR = 60 * MINUTE;
const EMAIL_MAX = 254;

/** Bei IPv6 zählt das /56-Netz, sonst umgeht ein Anschluss die Grenze durch Adresswechsel. */
const ip = (req: Request) => ipKeyGenerator(req.ip ?? '', 56);
const account = (_req: Request, res: Response) => `u${currentUser(res).userId}`;
const server = () => 'server';

function ipAndEmail(req: Request): string {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  // Läuft vor der Eingabeprüfung: erst kürzen, dann normalisieren. NFC rechnet bei vielen
  // kombinierenden Zeichen quadratisch, und kein Schlüssel soll den Speicher füllen.
  const key = typeof email === 'string' ? normalizeEmail(email.trim().slice(0, EMAIL_MAX)) : '';
  return `${ip(req)} ${key}`;
}

interface Rule {
  windowMs: number;
  limit: number;
  key: (req: Request, res: Response) => string;
  /** Zählen nur diese Antworten als Versuch? Ohne Angabe zählt jede Anfrage. */
  failures?: number[];
}

function tooMany(res: Response, resetTime: Date | undefined, windowMs: number): AppError {
  const wait = Math.max(1000, resetTime ? resetTime.getTime() - Date.now() : windowMs);
  const minutes = Math.ceil(wait / MINUTE);
  res.set('Retry-After', String(Math.ceil(wait / 1000)));
  return new AppError(
    429,
    'ZU_VIELE_VERSUCHE',
    `Zu viele Versuche. Bitte versuche es in ${minutes} ${minutes === 1 ? 'Minute' : 'Minuten'} erneut.`,
  );
}

function limiter(config: Config, { windowMs, limit, key, failures }: Rule): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator: key,
    standardHeaders: false,
    legacyHeaders: false,
    skip: () => config.rateLimitDisabled,
    ...(failures && {
      skipSuccessfulRequests: true,
      requestWasSuccessful: (_req: Request, res: Response) => !failures.includes(res.statusCode),
    }),
    handler: (req, res, next) => {
      const { resetTime } = (req as Request & { rateLimit: { resetTime?: Date } }).rateLimit;
      next(tooMany(res, resetTime, windowMs));
    },
  });
}

/** Mehrere Grenzen als eine Middleware, damit Router ihre Typen behalten. */
function chain(...limiters: RequestHandler[]): RequestHandler {
  return Router().use(...limiters);
}

/**
 * Je App einmal erzeugen (Zähler im Speicher). `join`, `passwordChange` und `accountDelete`
 * zählen je Konto und gehören deshalb HINTER requireAuth.
 */
export function createLimits(config: Config) {
  const make = (rule: Rule) => limiter(config, rule);
  const signIn = { windowMs: QUARTER, failures: [401] };
  const join = { failures: [400, 404] };
  return {
    api: make({ windowMs: MINUTE, limit: 300, key: ip }),
    login: chain(
      make({ ...signIn, limit: 10, key: ipAndEmail }),
      make({ ...signIn, limit: 30, key: ip }),
    ),
    register: make({ windowMs: HOUR, limit: 10, key: ip }),
    social: make({ windowMs: QUARTER, limit: 30, key: ip }),
    nonce: make({ windowMs: QUARTER, limit: 60, key: ip }),
    join: chain(
      make({ ...join, windowMs: QUARTER, limit: 10, key: account }),
      make({ ...join, windowMs: QUARTER, limit: 30, key: ip }),
      make({ ...join, windowMs: HOUR, limit: 200, key: server }),
    ),
    passwordChange: make({ windowMs: QUARTER, limit: 5, key: account, failures: [403] }),
    accountDelete: make({ windowMs: QUARTER, limit: 5, key: account, failures: [400, 403] }),
  };
}
