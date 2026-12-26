/** /api/wg/*: gründen, beitreten, verwalten, verlassen. */
import { Router } from 'express';
import { z } from 'zod';
import { parse, parseEmpty, pathId, text, type RouteDeps, memberOnly } from '../../http/routes.js';
import { currentActor, currentUser } from '../../middleware/auth.js';
import type { Guards } from '../../middleware/guards.js';
import { createWgService } from './service.js';

const createInput = z.strictObject({
  name: text(40, 'Bitte gib der WG einen Namen mit 1 bis 40 Zeichen.'),
});
const joinInput = z.strictObject({
  code: text(40, 'Bitte gib den Einladungscode ein, zum Beispiel KASTANIE-7K2QXM.'),
});

export function wgRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const wg = createWgService(db, { now });
  const { requireAuth, requireAdmin, limits } = guards;
  const member = memberOnly(guards);
  const router = Router();

  router.get('/', member, (_req, res) => {
    res.json(wg.get(currentActor(res)));
  });
  router.post('/', requireAuth, (req, res) => {
    res.status(201).json(wg.create(currentUser(res), parse(createInput, req.body)));
  });
  router.post('/join', requireAuth, limits.join, (req, res) => {
    res.json(wg.join(currentUser(res), parse(joinInput, req.body)));
  });
  router.post('/code', member, requireAdmin, (req, res) => {
    parseEmpty(req.body);
    res.json(wg.renewCode(currentActor(res)));
  });
  // Bei fremden IDs prüft der Service erst 404, dann 403; deshalb ohne requireAdmin.
  router.post('/members/:userId/admin', member, (req, res) => {
    parseEmpty(req.body);
    res.json(wg.makeAdmin(currentActor(res), { userId: pathId(req.params.userId) }));
  });
  router.delete('/members/:userId', member, (req, res) => {
    parseEmpty(req.body);
    res.json(wg.removeMember(currentActor(res), { userId: pathId(req.params.userId) }));
  });
  router.post('/members/:userId/restore', member, (req, res) => {
    parseEmpty(req.body);
    res.json(wg.restoreMember(currentActor(res), { userId: pathId(req.params.userId) }));
  });
  router.post('/leave', member, (req, res) => {
    parseEmpty(req.body);
    res.json(wg.leave(currentActor(res)));
  });
  return router;
}
