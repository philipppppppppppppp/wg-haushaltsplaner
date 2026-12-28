/** Einkauf abrechnen und zurücknehmen (US-F6-2). Beides ganz oder gar nicht. */
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { dayOf, type Clock } from '../../domain/clock.js';
import { notFound, undoImpossible } from '../../domain/errors.js';
import { insertExpense, viewExpense } from '../../domain/expenses.js';
import { listMembers } from '../../domain/members.js';
import { assertAmountCents } from '../../domain/money.js';
import { assertMayUndo, assertStillUndoable, undoUntil } from '../../domain/undo.js';
import { AppError } from '../../lib/errors.js';

/** AK-F6-2a: So viele Zeichen der Artikelnamen stehen im Zweck der Ausgabe. */
const NAMES_LENGTH = 40;

export function checkoutTitle(names: readonly string[]): string {
  const joined = [...names.join(', ')];
  const short = joined.slice(0, NAMES_LENGTH).join('');
  return `Einkauf: ${joined.length > NAMES_LENGTH ? `${short} …` : short}`;
}

export interface CheckoutInput {
  amountCents: number;
  /** Die Artikel im Korb, die die Person beim Abrechnen gesehen hat. */
  itemIds: number[];
}

interface CheckoutRow {
  expenseId: number;
  actorId: number;
  createdAt: string;
  undoneAt: string | null;
}

export function checkoutActions(db: Db, deps: Clock) {
  function cartItems(wgId: number): { id: number; name: string }[] {
    return db
      .prepare(
        `SELECT id, name FROM shopping_items
         WHERE wg_id = ? AND in_cart = 1 AND deleted_at IS NULL
         ORDER BY created_at DESC, id DESC`,
      )
      .all(wgId) as { id: number; name: string }[];
  }

  /** Die Namen im Korb, wenn er genau dem gesehenen Stand (`itemIds`) entspricht. */
  function seenCartNames(wgId: number, itemIds: readonly number[]): string[] {
    const cart = cartItems(wgId);
    if (cart.length === 0) {
      throw new AppError(
        409,
        'KORB_LEER',
        'Im Korb liegt nichts (mehr). Lege zuerst Artikel in den Korb.',
      );
    }
    const seen = new Set(itemIds);
    // Jeder Artikel im Korb wurde gesehen, und die Anzahl passt: nichts fehlt, nichts doppelt.
    if (itemIds.length !== cart.length || !cart.every((item) => seen.has(item.id))) {
      throw new AppError(
        409,
        'KORB_GEAENDERT',
        'Der Korb hat sich geändert. Prüfe die Artikel und den Betrag und rechne dann erneut ab.',
      );
    }
    return cart.map((item) => item.name);
  }

  /** Ausgabe auf alle Mitglieder, von der handelnden Person bezahlt; der Korb ist danach leer. */
  function create(actor: Actor, { amountCents, itemIds }: CheckoutInput) {
    assertAmountCents(amountCents);
    const names = seenCartNames(actor.wgId, itemIds);
    const now = deps.now();
    const expenseId = insertExpense(
      db,
      actor.wgId,
      {
        title: checkoutTitle(names),
        category: 'groceries',
        date: dayOf(now),
        amountCents,
        payerId: actor.userId,
        participantIds: listMembers(db, actor.wgId).map((m) => m.id),
      },
      now,
    );
    const checkoutId = db
      .prepare(
        `INSERT INTO shopping_checkouts (wg_id, expense_id, actor_id, created_at)
         VALUES (?, ?, ?, ?) RETURNING id`,
      )
      .pluck()
      .get(actor.wgId, expenseId, actor.userId, now.toISOString()) as number;
    db.prepare(
      `UPDATE shopping_items SET deleted_at = ?, checkout_id = ?
       WHERE wg_id = ? AND in_cart = 1 AND deleted_at IS NULL`,
    ).run(now.toISOString(), checkoutId, actor.wgId);
    return {
      checkoutId,
      expense: viewExpense(db, actor, expenseId),
      removedCount: names.length,
      undoUntil: undoUntil(now),
    };
  }

  /** AK-F6-2c: 409, wenn die Ausgabe inzwischen geändert oder gelöscht wurde. */
  function undo(actor: Actor, checkoutId: number): void {
    const checkout = db
      .prepare(
        `SELECT expense_id AS expenseId, actor_id AS actorId, created_at AS createdAt,
                undone_at AS undoneAt
         FROM shopping_checkouts WHERE id = ? AND wg_id = ?`,
      )
      .get(checkoutId, actor.wgId) as CheckoutRow | undefined;
    if (!checkout) throw notFound();
    assertMayUndo(actor, checkout.actorId);
    const now = deps.now();
    assertStillUndoable(checkout, now);
    const unchanged = db
      .prepare('SELECT 1 FROM expenses WHERE id = ? AND revision = 1')
      .get(checkout.expenseId);
    if (!unchanged) throw undoImpossible();
    db.prepare('UPDATE expenses SET deleted_at = ?, revision = revision + 1 WHERE id = ?').run(
      now.toISOString(),
      checkout.expenseId,
    );
    db.prepare(
      `UPDATE shopping_items SET deleted_at = NULL, checkout_id = NULL, in_cart = 1
       WHERE checkout_id = ?`,
    ).run(checkoutId);
    db.prepare('UPDATE shopping_checkouts SET undone_at = ? WHERE id = ?').run(
      now.toISOString(),
      checkoutId,
    );
  }

  return { create, undo };
}
