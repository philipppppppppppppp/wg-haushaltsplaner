/** Wie das Token reist: Cookie im Browser, Bearer in der nativen App (Login-Konzept Abschnitt 3). */
import type { CookieOptions, Request, Response } from 'express';
import type { Config } from '../config.js';
import { IDLE_MS, type ClientKind } from './sessions.js';

type CookieConfig = Pick<Config, 'cookieSecure'>;

export function cookieName(config: CookieConfig): string {
  return config.cookieSecure ? '__Host-wg_session' : 'wg_session';
}

function cookieOptions(config: CookieConfig): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', path: '/', secure: config.cookieSecure };
}

export function setSessionCookie(res: Response, config: CookieConfig, token: string): void {
  res.cookie(cookieName(config), token, { ...cookieOptions(config), maxAge: IDLE_MS });
}

export function clearSessionCookie(res: Response, config: CookieConfig): void {
  res.clearCookie(cookieName(config), cookieOptions(config));
}

/** Braucht cookie-parser davor. */
export function sessionCookie(req: Request, config: CookieConfig): string | undefined {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[cookieName(config)];
  return typeof value === 'string' && value !== '' ? value : undefined;
}

export interface SentToken {
  token: string;
  via: 'bearer' | 'cookie';
}

/** Gibt es einen Authorization-Header, gilt nur er; das Cookie wird dann nicht versucht. */
export function readToken(req: Request, config: CookieConfig): SentToken | null {
  const header = req.get('authorization');
  if (header !== undefined) {
    const token = /^Bearer ([\w-]+)$/i.exec(header)?.[1];
    return token ? { token, via: 'bearer' } : null;
  }
  const token = sessionCookie(req, config);
  return token ? { token, via: 'cookie' } : null;
}

export interface SessionContext {
  client: ClientKind;
  oldToken?: string;
}

/** `ctx` für register, login und loginSocial. */
export function sessionContext(req: Request, config: CookieConfig): SessionContext {
  const client = req.get('x-wg-client') === 'native' ? 'native' : 'web';
  const oldToken = readToken(req, config)?.token;
  return { client, ...(oldToken && { oldToken }) };
}

/**
 * Antwortet auf register, login und social: Der Browser bekommt das Cookie und im JSON weder
 * `token` noch `expiresAt`, die native App bekommt beides im JSON und kein Cookie.
 */
export function sendSession(
  res: Response,
  config: CookieConfig,
  ctx: SessionContext,
  session: { token: string; expiresAt: string },
  status = 200,
): void {
  const { token, expiresAt, ...body } = session;
  if (ctx.client === 'native') {
    res.status(status).json({ ...body, token, expiresAt });
    return;
  }
  setSessionCookie(res, config, token);
  res.status(status).json(body);
}
