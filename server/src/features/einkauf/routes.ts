/** /api/shopping*: Einkaufsliste und Abrechnen (F6). */
import { Router } from 'express';
import { z } from 'zod';
import { MAX_AMOUNT_CENTS } from '../../domain/money.js';
import { memberOnly, parse, parseEmpty, pathId, text, type RouteDeps } from '../../http/routes.js';
import { currentActor } from '../../middleware/auth.js';
import type { Guards } from '../../middleware/guards.js';
import { createEinkaufService } from './service.js';

const AMOUNT = 'Gib einen Betrag zwischen 0,01 € und 100.000,00 € ein, z. B. 12,50.';

const itemInput = z.strictObject({
  name: text(40, 'Gib 1 bis 40 Zeichen ein.'),
  quantity: text(12, 'Gib höchstens 12 Zeichen ein.', 0).optional(),
});
const itemPatch = z.strictObject({
  inCart: z.boolean({ error: 'Bitte sage, ob der Artikel im Korb liegt.' }),
});
/**
 * Weit über jedem echten Korb und noch deutlich unter der Grenze für die Anfragegröße (100 kB).
 * Ein vollerer Korb lässt sich in mehreren Schritten abrechnen.
 */
const MAX_CHECKOUT_ITEMS = 5000;
const ITEMS =
  `Schicke die Artikel im Korb mit, jeden nur einmal und höchstens ${MAX_CHECKOUT_ITEMS}. ` +
  'Lade die Seite neu oder lege einen Teil zurück auf die Liste.';

const isId = (value: unknown) => Number.isSafeInteger(value) && (value as number) > 0;

/** Ein Feld, eine Meldung: auch eine einzelne falsche ID zählt als `itemIds`. */
const itemIds = z.custom<number[]>(
  (value) =>
    Array.isArray(value) &&
    value.length <= MAX_CHECKOUT_ITEMS &&
    value.every(isId) &&
    new Set(value).size === value.length,
  { error: ITEMS },
);

const checkoutInput = z.strictObject({
  amountCents: z.int({ error: AMOUNT }).min(1, AMOUNT).max(MAX_AMOUNT_CENTS, AMOUNT),
  itemIds,
});

export function einkaufRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const einkauf = createEinkaufService(db, { now });
  const member = memberOnly(guards);
  const router = Router();

  router.get('/', member, (_req, res) => {
    res.json(einkauf.get(currentActor(res)));
  });
  router.post('/items', member, (req, res) => {
    const input = parse(itemInput, req.body);
    res.status(201).json(einkauf.add(currentActor(res), input));
  });
  router.patch('/items/:itemId', member, (req, res) => {
    const itemId = pathId(req.params.itemId);
    const { inCart } = parse(itemPatch, req.body);
    res.json(einkauf.setInCart(currentActor(res), { itemId, inCart }));
  });
  router.delete('/items/:itemId', member, (req, res) => {
    parseEmpty(req.body);
    res.json(einkauf.remove(currentActor(res), { itemId: pathId(req.params.itemId) }));
  });
  router.post('/items/:itemId/restore', member, (req, res) => {
    parseEmpty(req.body);
    res.json(einkauf.restore(currentActor(res), { itemId: pathId(req.params.itemId) }));
  });
  router.post('/checkout', member, (req, res) => {
    const input = parse(checkoutInput, req.body);
    res.status(201).json(einkauf.checkout(currentActor(res), input));
  });
  router.post('/checkouts/:checkoutId/undo', member, (req, res) => {
    parseEmpty(req.body);
    einkauf.undoCheckout(currentActor(res), {
      checkoutId: pathId(req.params.checkoutId),
    });
    res.status(204).end();
  });
  return router;
}
