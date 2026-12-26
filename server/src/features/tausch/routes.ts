/** /api/swaps*: Aufgaben tauschen (F2). */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  bodyId,
  parse,
  parseEmpty,
  pathId,
  type RouteDeps,
  memberOnly,
} from '../../http/routes.js';
import { currentActor } from '../../middleware/auth.js';
import type { Guards } from '../../middleware/guards.js';
import { createTauschService } from './service.js';

const swapInput = z.strictObject({
  taskId: bodyId('Bitte wähle eine deiner Aufgaben.'),
  toUserId: bodyId('Bitte wähle, wem du die Aufgabe anbietest.'),
  counterTaskId: bodyId('Bitte wähle eine Aufgabe der anderen Person.').optional(),
});

export function tauschRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const tausch = createTauschService(db, { now });
  const member = memberOnly(guards);
  const router = Router();

  router.get('/', member, (_req, res) => {
    res.json(tausch.list(currentActor(res)));
  });
  router.post('/', member, (req, res) => {
    const input = parse(swapInput, req.body);
    res.status(201).json(tausch.offer(currentActor(res), input));
  });

  const answer =
    (action: 'accept' | 'decline' | 'withdraw'): RequestHandler =>
    (req, res) => {
      parseEmpty(req.body);
      res.json(tausch[action](currentActor(res), { swapId: pathId(req.params.swapId) }));
    };
  router.post('/:swapId/accept', member, answer('accept'));
  router.post('/:swapId/decline', member, answer('decline'));
  router.post('/:swapId/withdraw', member, answer('withdraw'));
  return router;
}
