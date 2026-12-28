/** /api/expenses* und /api/expense-stats: Ausgaben und Auswertung (F4). */
import { Router } from 'express';
import { z } from 'zod';
import { CATEGORY_NAMES, type Category } from '../../domain/expenses.js';
import { MAX_AMOUNT_CENTS } from '../../domain/money.js';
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
import { createKostenService } from './service.js';

const AMOUNT = 'Gib einen Betrag zwischen 0,01 € und 100.000,00 € ein, z. B. 12,50.';
const PEOPLE = 'Wähle mindestens eine Person, jede nur einmal.';
const MONTHS = 'Bitte nimm eine Anzahl von 1 bis 24 Monaten.';
const MONTH = 'Bitte wähle einen Monat in der Form JJJJ-MM, z. B. 2026-12.';
/** Weit über jeder WG; begrenzt nur, wie viel überhaupt geprüft wird. */
const MAX_PEOPLE = 100;

const category = z.enum(Object.keys(CATEGORY_NAMES) as [Category, ...Category[]], {
  error: 'Wähle eine Kategorie aus der Liste.',
});

const isId = (value: unknown) => Number.isSafeInteger(value) && (value as number) > 0;

/** Ein Feld, eine Meldung: auch eine einzelne falsche ID zählt als `participantIds`. */
const participantIds = z.custom<number[]>(
  (value) =>
    Array.isArray(value) &&
    value.length >= 1 &&
    value.length <= MAX_PEOPLE &&
    value.every(isId) &&
    new Set(value).size === value.length,
  { error: PEOPLE },
);

const expenseInput = z.strictObject({
  amountCents: z.int({ error: AMOUNT }).min(1, AMOUNT).max(MAX_AMOUNT_CENTS, AMOUNT),
  category,
  date: calendarDay(),
  payerId: bodyId('Wähle als Zahler eine Person aus deiner WG.'),
  participantIds,
  title: text(60, 'Der Zweck darf höchstens 60 Zeichen haben.', 0).optional(),
});

const month = z
  .string({ error: MONTH })
  .max(7, { error: MONTH, abort: true })
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: MONTH });

const listQuery = z.object({
  category: category.optional(),
  months: z
    .string({ error: MONTHS })
    .max(2, { error: MONTHS, abort: true })
    .regex(/^\d+$/, { error: MONTHS })
    .transform(Number)
    .refine((months) => months >= 1 && months <= 24, { error: MONTHS })
    .default(2),
  before: month.optional(),
});
const statsQuery = z.object({ month: month.optional() });

export function kostenRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const kosten = createKostenService(db, { now });
  const member = memberOnly(guards);
  const router = Router();

  router.get('/expenses', member, (req, res) => {
    res.json(kosten.list(currentActor(res), parse(listQuery, req.query)));
  });
  router.post('/expenses', member, (req, res) => {
    const input = parse(expenseInput, req.body);
    res.status(201).json(kosten.create(currentActor(res), input));
  });
  router.put('/expenses/:expenseId', member, (req, res) => {
    const expenseId = pathId(req.params.expenseId);
    const input = parse(expenseInput, req.body);
    res.json(kosten.update(currentActor(res), { ...input, expenseId }));
  });
  router.delete('/expenses/:expenseId', member, (req, res) => {
    parseEmpty(req.body);
    res.json(
      kosten.remove(currentActor(res), {
        expenseId: pathId(req.params.expenseId),
      }),
    );
  });
  router.post('/expenses/:expenseId/restore', member, (req, res) => {
    parseEmpty(req.body);
    res.json(
      kosten.restore(currentActor(res), {
        expenseId: pathId(req.params.expenseId),
      }),
    );
  });
  router.get('/expense-stats', member, (req, res) => {
    res.json(kosten.stats(currentActor(res), parse(statsQuery, req.query)));
  });
  return router;
}
