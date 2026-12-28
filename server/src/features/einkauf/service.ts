/** Einkaufsliste pflegen und abrechnen (US-F6-1, US-F6-2). */
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import type { Clock } from '../../domain/clock.js';
import { notFound } from '../../domain/errors.js';
import { listMembers, personResolver, type PersonRef } from '../../domain/members.js';
import {
  assertMayUndo,
  assertStillUndoable,
  findUndo,
  markUndone,
  recordUndo,
  undoUntil,
} from '../../domain/undo.js';
import { AppError } from '../../lib/errors.js';
import { checkoutActions } from './checkout.js';

/** AK-F6-1b */
const QUICK = [
  'Milch',
  'Brot',
  'Eier',
  'Spülmittel',
  'Klopapier',
  'Kaffee',
  'Nudeln',
  'Butter',
] as const;
const MAX_SUGGESTIONS = 6;
const OVERVIEW_ITEMS = 6;

export interface ShoppingItemInput {
  name: string;
  quantity?: string;
}

export interface ShoppingItemView {
  id: number;
  name: string;
  quantity: string;
  inCart: boolean;
  addedBy: PersonRef;
  createdAt: string;
}

interface ItemRow extends Omit<ShoppingItemView, 'inCart' | 'addedBy'> {
  inCart: number;
  addedBy: number;
}

/** AK-F6-1a: Name 1 bis 40, Menge 0 bis 12 Zeichen. */
function assertLengths(name: string, quantity: string): void {
  const fields = {
    ...((name === '' || [...name].length > 40) && { name: 'Gib 1 bis 40 Zeichen ein.' }),
    ...([...quantity].length > 12 && { quantity: 'Gib höchstens 12 Zeichen ein.' }),
  };
  if (Object.keys(fields).length === 0) return;
  throw new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', fields);
}

export function createEinkaufService(db: Db, deps: Clock) {
  const checkouts = checkoutActions(db, deps);

  /** Sichtbare Artikel der WG, neueste zuerst. */
  function items(wgId: number, itemId: number | null = null): ShoppingItemView[] {
    const person = personResolver(listMembers(db, wgId));
    const rows = db
      .prepare(
        `SELECT id, name, quantity, in_cart AS inCart, added_by AS addedBy, created_at AS createdAt
         FROM shopping_items
         WHERE wg_id = ? AND deleted_at IS NULL AND (? IS NULL OR id = ?)
         ORDER BY created_at DESC, id DESC`,
      )
      .all(wgId, itemId, itemId) as ItemRow[];
    return rows.map((r) => ({ ...r, inCart: r.inCart === 1, addedBy: person(r.addedBy) }));
  }

  /** 404 für entfernte, abgerechnete, unbekannte und fremde Artikel. */
  function requireItem(wgId: number, itemId: number): ShoppingItemView {
    const [item] = items(wgId, itemId);
    if (!item) throw notFound();
    return item;
  }

  return {
    get(actor: Actor) {
      const list = items(actor.wgId);
      const listed = new Set(list.map((i) => i.name.toLocaleLowerCase('de')));
      const suggestions = QUICK.filter((q) => !listed.has(q.toLocaleLowerCase('de')));
      return { items: list, suggestions: suggestions.slice(0, MAX_SUGGESTIONS) };
    },

    /** Für die Übersicht: Zahl der offenen Artikel und die ersten 6 davon. */
    openSummary(actor: Actor) {
      const open = items(actor.wgId).filter((i) => !i.inCart);
      return { shoppingOpenCount: open.length, shoppingItems: open.slice(0, OVERVIEW_ITEMS) };
    },

    add(actor: Actor, input: ShoppingItemInput): ShoppingItemView {
      const name = input.name.trim();
      const quantity = input.quantity?.trim() ?? '';
      assertLengths(name, quantity);
      return db
        .transaction(() => {
          const id = db
            .prepare(
              `INSERT INTO shopping_items (wg_id, name, quantity, added_by, created_at)
               VALUES (?, ?, ?, ?, ?) RETURNING id`,
            )
            .pluck()
            .get(actor.wgId, name, quantity, actor.userId, deps.now().toISOString()) as number;
          return requireItem(actor.wgId, id);
        })
        .immediate();
    },

    /** AK-F6-1c: Jedes Mitglied; zweimal dasselbe ändert nichts. */
    setInCart(actor: Actor, input: { itemId: number; inCart: boolean }): ShoppingItemView {
      return db
        .transaction(() => {
          requireItem(actor.wgId, input.itemId);
          db.prepare('UPDATE shopping_items SET in_cart = ? WHERE id = ?').run(
            input.inCart ? 1 : 0,
            input.itemId,
          );
          return requireItem(actor.wgId, input.itemId);
        })
        .immediate();
    },

    remove(actor: Actor, input: { itemId: number }) {
      return db
        .transaction(() => {
          requireItem(actor.wgId, input.itemId);
          const now = deps.now();
          db.prepare('UPDATE shopping_items SET deleted_at = ? WHERE id = ?').run(
            now.toISOString(),
            input.itemId,
          );
          recordUndo(db, {
            wgId: actor.wgId,
            kind: 'item_remove',
            targetId: input.itemId,
            actorId: actor.userId,
            snapshot: {},
            now,
          });
          return { undoUntil: undoUntil(now) };
        })
        .immediate();
    },

    restore(actor: Actor, input: { itemId: number }): ShoppingItemView {
      return db
        .transaction(() => {
          const operation = findUndo(db, actor.wgId, 'item_remove', input.itemId);
          if (!operation) throw notFound();
          assertMayUndo(actor, operation.actorId);
          assertStillUndoable(operation, deps.now());
          db.prepare('UPDATE shopping_items SET deleted_at = NULL WHERE id = ?').run(input.itemId);
          markUndone(db, operation.id, deps.now());
          return requireItem(actor.wgId, input.itemId);
        })
        .immediate();
    },

    checkout(actor: Actor, input: { amountCents: number }) {
      return db.transaction(() => checkouts.create(actor, input.amountCents)).immediate();
    },

    undoCheckout(actor: Actor, input: { checkoutId: number }): void {
      db.transaction(() => checkouts.undo(actor, input.checkoutId)).immediate();
    },
  };
}
