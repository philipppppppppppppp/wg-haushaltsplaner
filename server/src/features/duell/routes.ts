/** /api/duels*: Duell um Aufgaben (F3). */
import { Router, type RequestHandler } from 'express';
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
import { isMoves, type Move } from './evaluate.js';
import { createDuellService } from './service.js';

const stakeTaskId = bodyId('Bitte wähle eine deiner Aufgaben als Einsatz.');
/** Ein Feld, eine Meldung: auch ein einzelner falscher Zug zählt als `moves`. */
const moves = z.custom<Move[]>(isMoves, {
  error: 'Wähle für alle 3 Runden Schere, Stein oder Papier.',
});

const duelInput = z.strictObject({
  opponentId: bodyId('Bitte wähle, wen du herausforderst.'),
  stakeTaskId,
  moves,
});
const playInput = z.strictObject({ stakeTaskId, moves });

export function duellRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const duell = createDuellService(db, { now });
  const member = memberOnly(guards);
  const router = Router();

  router.get('/', member, (_req, res) => {
    res.json(duell.list(currentActor(res)));
  });
  router.post('/', member, (req, res) => {
    const input = parse(duelInput, req.body);
    res.status(201).json(duell.challenge(currentActor(res), input));
  });
  router.post('/:duelId/play', member, (req, res) => {
    const duelId = pathId(req.params.duelId);
    const input = parse(playInput, req.body);
    res.json(duell.play(currentActor(res), { duelId, ...input }));
  });

  const end =
    (action: 'decline' | 'withdraw'): RequestHandler =>
    (req, res) => {
      parseEmpty(req.body);
      res.json(duell[action](currentActor(res), { duelId: pathId(req.params.duelId) }));
    };
  router.post('/:duelId/decline', member, end('decline'));
  router.post('/:duelId/withdraw', member, end('withdraw'));
  return router;
}
