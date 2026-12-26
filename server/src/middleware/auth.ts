/** Türsteher: angemeldet (401), in einer WG (409), Admin (403). Login-Konzept Abschnitt 12. */
import type { RequestHandler, Response } from 'express';
import type { Config } from '../config.js';
import type { Db } from '../db/database.js';
import type { Actor } from '../domain/actor.js';
import { adminOnly } from '../domain/errors.js';
import { findMembership } from '../domain/members.js';
import { AppError } from '../lib/errors.js';
import { useSession } from './sessions.js';
import { readToken, setSessionCookie } from './transport.js';

export interface SessionUser {
  userId: number;
  sessionId: number;
}

export const notLoggedIn = () => new AppError(401, 'NICHT_ANGEMELDET', 'Bitte melde dich an.');

/** Die angemeldete Person, abgelegt von requireAuth. */
export function currentUser(res: Response): SessionUser {
  const user = res.locals.user as SessionUser | undefined;
  if (!user) throw notLoggedIn();
  return user;
}

/** Person, WG und Rolle aus der Datenbank, abgelegt von requireWg. */
export function currentActor(res: Response): Actor {
  const actor = res.locals.actor as Actor | undefined;
  if (!actor) throw new Error('requireWg fehlt vor diesem Handler');
  return actor;
}

export function requireAuth(deps: { db: Db; config: Config; now: () => Date }): RequestHandler {
  return (req, res, next) => {
    const sent = readToken(req, deps.config);
    const session = sent && useSession(deps.db, sent.token, deps.now());
    if (!sent || !session) throw notLoggedIn();
    if (session.extended && sent.via === 'cookie') {
      setSessionCookie(res, deps.config, sent.token);
    }
    res.locals.user = { userId: session.userId, sessionId: session.sessionId };
    next();
  };
}

/** Liest die Mitgliedschaft bei jeder Anfrage neu, damit Entfernen sofort wirkt (AK-A-5d). */
export function requireWg(db: Db): RequestHandler {
  return (_req, res, next) => {
    const { userId } = currentUser(res);
    const membership = findMembership(db, userId);
    if (!membership) {
      throw new AppError(409, 'KEINE_WG', 'Gründe zuerst eine WG oder tritt mit einem Code bei.');
    }
    res.locals.actor = { userId, ...membership } satisfies Actor;
    next();
  };
}

export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (currentActor(res).role !== 'admin') throw adminOnly();
  next();
};
