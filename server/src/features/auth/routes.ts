/** /api/auth/*: Eingaben prüfen, Service aufrufen, Sitzung als Cookie oder Token antworten. */
import { Router } from 'express';
import { z } from 'zod';
import { parse, parseEmpty, secret, text, type RouteDeps } from '../../http/routes.js';
import { HIDDEN_IN_EMAIL } from '../../lib/email.js';
import { currentUser } from '../../middleware/auth.js';
import type { Guards } from '../../middleware/guards.js';
import {
  clearSessionCookie,
  readToken,
  sendSession,
  sessionContext,
} from '../../middleware/transport.js';
import { createAuthService, type AuthDeps, type AuthService } from './service.js';

/**
 * Dasselbe Muster wie `Email` in openapi.yaml; Umlaute sind erlaubt. Die Teile der Domain
 * enthalten keinen Punkt, deshalb läuft es linear (kein ReDoS).
 */
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const EMAIL_MESSAGE = 'Bitte gib eine gültige E-Mail-Adresse ein.';
const NAME_MESSAGE = 'Bitte gib einen Namen mit 1 bis 30 Zeichen ein.';
const PASSWORD_MESSAGE = 'Bitte gib dein Passwort ein (höchstens 128 Zeichen).';
const NEW_PASSWORD_MESSAGE = 'Bitte nimm ein Passwort mit 8 bis 128 Zeichen.';
const SOCIAL_MESSAGE = 'Die Anmeldung beim Anbieter war unvollständig. Bitte versuche es erneut.';

const name = text(30, NAME_MESSAGE);
const email = z
  .string({ error: EMAIL_MESSAGE })
  .trim()
  .max(254, { error: EMAIL_MESSAGE, abort: true }) // bricht vor der Regex ab
  .regex(EMAIL, { error: EMAIL_MESSAGE })
  .refine((value) => !HIDDEN_IN_EMAIL.test(value), { error: EMAIL_MESSAGE });

const registerInput = z.strictObject({
  name,
  email,
  password: secret(8, 128, NEW_PASSWORD_MESSAGE),
});
const loginInput = z.strictObject({ email, password: secret(1, 128, PASSWORD_MESSAGE) });
const socialInput = z.strictObject({
  provider: z.enum(['apple', 'google'], { error: 'Bitte wähle Apple oder Google.' }),
  idToken: secret(1, 4096, SOCIAL_MESSAGE),
  nonce: secret(43, 43, SOCIAL_MESSAGE),
  name: secret(0, 80, NAME_MESSAGE).optional(),
});
const passwordInput = z.strictObject({
  currentPassword: secret(1, 128, PASSWORD_MESSAGE),
  newPassword: secret(8, 128, NEW_PASSWORD_MESSAGE),
});
const nameInput = z.strictObject({ name });

/** Anbieter, Registrieren, Anmelden: ohne Sitzung erreichbar. */
function signIn(router: Router, auth: AuthService, { config }: RouteDeps, guards: Guards): void {
  const { limits } = guards;

  router.get('/providers', (_req, res) => {
    res.json(auth.providers());
  });
  router.post('/register', limits.register, async (req, res) => {
    const input = parse(registerInput, req.body);
    const ctx = sessionContext(req, config);
    sendSession(res, config, ctx, await auth.register(input, ctx), 201);
  });
  router.post('/login', limits.login, async (req, res) => {
    const input = parse(loginInput, req.body);
    const ctx = sessionContext(req, config);
    sendSession(res, config, ctx, await auth.login(input, ctx));
  });
  router.post('/nonce', limits.nonce, (req, res) => {
    parseEmpty(req.body);
    res.json(auth.createNonce());
  });
  router.post('/social', limits.social, async (req, res) => {
    const input = parse(socialInput, req.body);
    const ctx = sessionContext(req, config);
    sendSession(res, config, ctx, await auth.loginSocial(input, ctx));
  });
}

/** Abmelden, Profil und Passwort. */
function session(router: Router, auth: AuthService, { config }: RouteDeps, guards: Guards): void {
  const { requireAuth, limits } = guards;

  router.post('/logout', (req, res) => {
    parseEmpty(req.body);
    auth.logout(readToken(req, config)?.token);
    clearSessionCookie(res, config);
    res.status(204).end();
  });
  router.post('/logout-all', requireAuth, (req, res) => {
    parseEmpty(req.body);
    auth.logoutAll(currentUser(res));
    clearSessionCookie(res, config);
    res.status(204).end();
  });
  router.get('/me', requireAuth, (_req, res) => {
    res.json(auth.getMe(currentUser(res)));
  });
  router.patch('/me', requireAuth, (req, res) => {
    res.json(auth.updateMe(currentUser(res), parse(nameInput, req.body)));
  });
  router.put('/password', requireAuth, limits.passwordChange, async (req, res) => {
    await auth.changePassword(currentUser(res), parse(passwordInput, req.body));
    res.status(204).end();
  });
}

/** `keys` ersetzen nur Tests (statt der öffentlichen Schlüssel von Apple und Google). */
export function authRouter(deps: RouteDeps, guards: Guards, keys?: AuthDeps['keys']): Router {
  const { db, config, now } = deps;
  const auth = createAuthService(db, {
    now,
    googleClientIds: config.googleClientIds,
    appleClientIds: config.appleClientIds,
    ...(keys && { keys }),
  });
  const router = Router();
  signIn(router, auth, deps, guards);
  session(router, auth, deps, guards);
  return router;
}
