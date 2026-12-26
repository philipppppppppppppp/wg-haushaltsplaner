/**
 * Test-App für Anmeldung und Türsteher: echte createApp mit Test-Routen, die die Middleware so
 * benutzen, wie es die Router aus #10 tun sollen. Echte SQLite-Datenbank, stellbare Uhr.
 */
import request, { type Response } from 'supertest';
import { createApp, type AppDeps, type MountRoutes } from '../app.js';
import { loadConfig } from '../config.js';
import { migrate, openDatabase, type Db } from '../db/database.js';
import { createAuthService, type AuthDeps } from '../features/auth/service.js';
import { createWgService } from '../features/wg/service.js';
import { createLogger } from '../lib/logger.js';
import { currentActor, currentUser } from '../middleware/auth.js';
import { startSession } from '../middleware/sessions.js';
import {
  clearSessionCookie,
  readToken,
  sendSession,
  sessionContext,
} from '../middleware/transport.js';
import { START } from './fixture.js';

export const PASSWORD = 'ein-gutes-langes-passwort';

function routes(keys: AuthDeps['keys']): MountRoutes {
  return (api, guards, { db, config, now }) => {
    const auth = createAuthService(db, {
      now,
      googleClientIds: config.googleClientIds,
      appleClientIds: config.appleClientIds,
      ...(keys && { keys }),
    });
    const wg = createWgService(db, { now });
    const { requireAuth, requireWg, requireAdmin, limits } = guards;

    api.get('/auth/providers', (_req, res) => void res.json(auth.providers()));
    api.post('/auth/register', limits.register, async (req, res) => {
      const ctx = sessionContext(req, config);
      sendSession(res, config, ctx, await auth.register(req.body, ctx), 201);
    });
    api.post('/auth/login', limits.login, async (req, res) => {
      const ctx = sessionContext(req, config);
      sendSession(res, config, ctx, await auth.login(req.body, ctx));
    });
    api.post('/auth/nonce', limits.nonce, (_req, res) => void res.json(auth.createNonce()));
    api.post('/auth/social', limits.social, async (req, res) => {
      const ctx = sessionContext(req, config);
      sendSession(res, config, ctx, await auth.loginSocial(req.body, ctx));
    });
    api.post('/auth/logout', (req, res) => {
      auth.logout(readToken(req, config)?.token);
      clearSessionCookie(res, config);
      res.status(204).end();
    });
    api.post('/auth/logout-all', requireAuth, (_req, res) => {
      auth.logoutAll(currentUser(res));
      clearSessionCookie(res, config);
      res.status(204).end();
    });
    api.get('/auth/me', requireAuth, (_req, res) => void res.json(auth.getMe(currentUser(res))));
    api.patch('/auth/me', requireAuth, (req, res) => {
      res.json(auth.updateMe(currentUser(res), req.body));
    });
    api.put('/auth/password', requireAuth, limits.passwordChange, async (req, res) => {
      await auth.changePassword(currentUser(res), req.body);
      res.status(204).end();
    });
    api.post('/wg/join', requireAuth, limits.join, (req, res) => {
      res.json(wg.join(currentUser(res), req.body));
    });
    api.get('/wg', requireAuth, requireWg, (_req, res) => void res.json(wg.get(currentActor(res))));
    api.post('/wg/code', requireAuth, requireWg, requireAdmin, (_req, res) => {
      res.json(wg.renewCode(currentActor(res)));
    });
    api.delete('/account', requireAuth, limits.accountDelete, (req, res) => {
      res.status((req.body as { status: number }).status).end();
    });
    // Nur für Tests: Fehlerpfade.
    api.post('/boom', requireAuth, () => {
      throw new Error('kaputt');
    });
    api.get('/vergessen', (_req, res) => void res.json(currentActor(res)));
  };
}

export interface Options {
  env?: Record<string, string>;
  keys?: AuthDeps['keys'];
  dbFile?: string;
}

export function authApp({ env = {}, keys, dbFile = ':memory:' }: Options = {}) {
  const db: Db = openDatabase(dbFile);
  migrate(db);
  const clock = {
    time: new Date(START),
    now: () => new Date(clock.time),
    advanceDays: (days: number) => {
      clock.time = new Date(clock.time.getTime() + days * 86_400_000);
    },
  };
  const logs: string[] = [];
  const deps: AppDeps = {
    db,
    config: loadConfig({ NODE_ENV: 'test', CLIENT_DIST: '/gibt-es-nicht', ...env }),
    logger: createLogger('debug', (line) => logs.push(line)),
    now: clock.now,
  };
  const app = createApp(deps, routes(keys));

  /** Konto ohne teures Hashen, mit fertiger Sitzung (für Grenz-Tests). */
  function quickUser(email: string) {
    const userId = db
      .prepare("INSERT INTO users (email, display_name) VALUES (?, 'Test') RETURNING id")
      .pluck()
      .get(email) as number;
    return { userId, token: startSession(db, { userId, client: 'native' }, clock.now()).token };
  }

  return { app, db, clock, logs, config: deps.config, quickUser };
}

export type TestApp = ReturnType<typeof authApp>;

/** Anfragen, wie der Browser (Cookie) bzw. die native App (Bearer) sie schickt. */
export const web = (app: TestApp['app']) => ({
  post: (url: string) => request(app).post(url).set('X-WG-Client', 'web'),
  put: (url: string) => request(app).put(url).set('X-WG-Client', 'web'),
});

export const bearer = (token: string) => `Bearer ${token}`;

export function cookieOf(res: Response): string {
  const header = res.headers['set-cookie'] as unknown as string[] | undefined;
  return header?.[0]?.split(';')[0] ?? '';
}

export async function registerNative(app: TestApp['app'], email: string, name = 'Lea') {
  const res = await request(app)
    .post('/api/auth/register')
    .set('X-WG-Client', 'native')
    .send({ name, email, password: PASSWORD });
  return res.body as { token: string; user: { id: number; email: string } };
}
