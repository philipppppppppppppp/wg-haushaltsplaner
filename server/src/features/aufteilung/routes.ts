/** /api/settlement*: Salden, Ausgleichsvorschläge und Zahlungen (F5). */
import { Router } from 'express';
import { z } from 'zod';
import {
  bodyId,
  memberOnly,
  parse,
  parseEmpty,
  pathId,
  type RouteDeps,
} from '../../http/routes.js';
import { currentActor } from '../../middleware/auth.js';
import type { Guards } from '../../middleware/guards.js';
import { createAufteilungService } from './service.js';

/** Werte genau wie im Vorschlag; ob er noch passt, prüft der Service. */
const AGAIN = 'Lade die Seite neu und wähle den Vorschlag noch einmal.';

const paymentInput = z.strictObject({
  fromUserId: bodyId(AGAIN),
  toUserId: bodyId(AGAIN),
  amountCents: z.int({ error: AGAIN }).positive({ error: AGAIN }),
  lastPaymentId: bodyId(AGAIN).nullable(),
});

export function aufteilungRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const aufteilung = createAufteilungService(db, { now });
  const member = memberOnly(guards);
  const router = Router();

  router.get('/', member, (_req, res) => {
    res.json(aufteilung.get(currentActor(res)));
  });
  router.post('/payments', member, (req, res) => {
    const input = parse(paymentInput, req.body);
    res.status(201).json(aufteilung.pay(currentActor(res), input));
  });
  router.post('/payments/:paymentId/undo', member, (req, res) => {
    parseEmpty(req.body);
    aufteilung.undoPayment(currentActor(res), {
      paymentId: pathId(req.params.paymentId),
    });
    res.status(204).end();
  });
  return router;
}
