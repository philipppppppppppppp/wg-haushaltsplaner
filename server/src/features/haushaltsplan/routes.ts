/** /api/tasks* und /api/completions*: der Haushaltsplan (F1). */
import { Router } from 'express';
import { z } from 'zod';
import {
  bodyId,
  calendarDay,
  parse,
  parseEmpty,
  pathId,
  text,
  type RouteDeps,
  memberOnly,
} from '../../http/routes.js';
import { currentActor } from '../../middleware/auth.js';
import type { Guards } from '../../middleware/guards.js';
import { createHaushaltsplanService } from './service.js';

const LIMIT_MESSAGE = 'Bitte nimm eine Anzahl von 1 bis 50.';

const fields = {
  title: text(60, 'Bitte gib der Aufgabe einen Namen mit 1 bis 60 Zeichen.'),
  intervalDays: z.literal([1, 2, 3, 7, 14, 30], {
    error: 'Bitte wähle 1, 2, 3, 7, 14 oder 30 Tage.',
  }),
  dueDate: calendarDay(),
  assigneeId: bodyId('Bitte wähle eine Person aus der WG.'),
};

const taskInput = z.strictObject({ ...fields, assigneeId: fields.assigneeId.optional() });
const taskPatch = z
  .strictObject({ ...fields, paused: z.boolean() })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { error: 'Bitte ändere mindestens ein Feld.' });
const completeInput = z.strictObject({ dueDate: fields.dueDate });
const completionQuery = z.object({
  limit: z
    .string({ error: LIMIT_MESSAGE })
    .regex(/^\d+$/, { error: LIMIT_MESSAGE })
    .transform(Number)
    .refine((limit) => limit >= 1 && limit <= 50, { error: LIMIT_MESSAGE })
    .default(10),
});

export function haushaltsplanRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const plan = createHaushaltsplanService(db, { now });
  const member = memberOnly(guards);
  const router = Router();

  router.get('/tasks', member, (_req, res) => {
    res.json(plan.list(currentActor(res)));
  });
  router.post('/tasks', member, (req, res) => {
    const input = parse(taskInput, req.body);
    res.status(201).json(plan.create(currentActor(res), input));
  });
  router.patch('/tasks/:taskId', member, (req, res) => {
    const taskId = pathId(req.params.taskId);
    const patch = parse(taskPatch, req.body);
    res.json(plan.update(currentActor(res), { ...patch, taskId }));
  });
  router.delete('/tasks/:taskId', member, (req, res) => {
    parseEmpty(req.body);
    res.json(plan.remove(currentActor(res), { taskId: pathId(req.params.taskId) }));
  });
  router.post('/tasks/:taskId/restore', member, (req, res) => {
    parseEmpty(req.body);
    res.json(plan.restore(currentActor(res), { taskId: pathId(req.params.taskId) }));
  });
  router.post('/tasks/:taskId/complete', member, (req, res) => {
    const taskId = pathId(req.params.taskId);
    const { dueDate } = parse(completeInput, req.body);
    res.json(plan.complete(currentActor(res), { taskId, dueDate }));
  });
  router.get('/completions', member, (req, res) => {
    res.json(plan.listCompletions(currentActor(res), parse(completionQuery, req.query)));
  });
  router.post('/completions/:completionId/undo', member, (req, res) => {
    parseEmpty(req.body);
    const completionId = pathId(req.params.completionId);
    res.json(plan.undoCompletion(currentActor(res), { completionId }));
  });
  return router;
}
