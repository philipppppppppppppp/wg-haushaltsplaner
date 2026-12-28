/** /api/account*: Datenauskunft und Konto löschen (US-D-1, US-D-2). Beides geht auch ohne WG. */
import { Router } from 'express';
import { z } from 'zod';
import { parse, secret, type RouteDeps } from '../../http/routes.js';
import { currentUser } from '../../middleware/auth.js';
import type { Guards } from '../../middleware/guards.js';
import { clearSessionCookie } from '../../middleware/transport.js';
import { createDatenschutzService } from './service.js';

/** Ein leerer Text ist eine fehlende Bestätigung; das meldet der Service. */
const accountInput = z
  .strictObject({
    password: secret(0, 128, 'Bitte gib dein Passwort ein (höchstens 128 Zeichen).').optional(),
    confirm: secret(0, 20, 'Tippe LÖSCHEN ein.').optional(),
  })
  .refine((input) => input.password === undefined || input.confirm === undefined, {
    path: ['confirm'],
    error: 'Schicke entweder dein Passwort oder LÖSCHEN, nicht beides.',
  });

export function datenschutzRouter({ db, config, now }: RouteDeps, guards: Guards): Router {
  const datenschutz = createDatenschutzService(db, { now });
  const { requireAuth, limits } = guards;
  const router = Router();

  router.get('/export', requireAuth, (_req, res) => {
    res.json(datenschutz.exportData(currentUser(res)));
  });
  router.delete('/', requireAuth, limits.accountDelete, async (req, res) => {
    const input = parse(accountInput, req.body ?? {});
    await datenschutz.deleteAccount(currentUser(res), input);
    clearSessionCookie(res, config);
    res.status(204).end();
  });
  return router;
}
