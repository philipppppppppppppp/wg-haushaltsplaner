/** /api/absences*: wer wann weg ist (F7). */
import { Router } from 'express';
import { z } from 'zod';
import {
  bodyId,
  calendarDay,
  memberOnly,
  parse,
  parseEmpty,
  pathId,
  text,
  type RouteDeps,
} from '../../http/routes.js';
import { currentActor } from '../../middleware/auth.js';
import type { Guards } from '../../middleware/guards.js';
import { createAnwesenheitService } from './service.js';

/** Ob `to` zu `from` passt, prüft der Service und meldet es am Feld `to`. */
const absenceInput = z.strictObject({
  userId: bodyId('Wähle eine Person aus deiner WG.').optional(),
  from: calendarDay(),
  to: calendarDay(),
  reason: text(40, 'Gib höchstens 40 Zeichen ein.', 0).optional(),
});

export function anwesenheitRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const anwesenheit = createAnwesenheitService(db, { now });
  const member = memberOnly(guards);
  const router = Router();

  router.get('/', member, (_req, res) => {
    res.json(anwesenheit.list(currentActor(res)));
  });
  router.post('/', member, (req, res) => {
    const input = parse(absenceInput, req.body);
    res.status(201).json(anwesenheit.create(currentActor(res), input));
  });
  router.delete('/:absenceId', member, (req, res) => {
    parseEmpty(req.body);
    res.json(anwesenheit.remove(currentActor(res), { absenceId: pathId(req.params.absenceId) }));
  });
  router.post('/:absenceId/restore', member, (req, res) => {
    parseEmpty(req.body);
    res.json(anwesenheit.restore(currentActor(res), { absenceId: pathId(req.params.absenceId) }));
  });
  return router;
}
